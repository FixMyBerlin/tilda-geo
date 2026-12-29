import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { proxyExternalUrl } from './proxyExternalUrl'
import { proxyS3Url } from './proxyS3Url.server'

const s3Fetch = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubEnv('S3_KEY', 'test-key')
  vi.stubEnv('S3_SECRET', 'test-secret')
  vi.stubEnv('S3_REGION', 'eu-central-1')
  vi.stubGlobal('fetch', s3Fetch)
})

afterEach(() => {
  s3Fetch.mockReset()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function expectCors(response: Response) {
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
  expect(response.headers.get('Access-Control-Expose-Headers')).toContain('ETag')
  // Only the preflight names the allowed request headers.
  expect(response.headers.get('Access-Control-Allow-Headers')).toBeNull()
}

describe('proxies answer with CORS headers, also on errors', () => {
  const request = new Request('https://tilda-geo.de/api/uploads/x.geojson')

  test('S3: error, 304 and file', async () => {
    s3Fetch.mockResolvedValue(new Response(null, { status: 500 }))
    const failed = await proxyS3Url(request, 'https://bucket.s3.example/x.pmtiles')
    expect(failed.status).toBe(500)
    expectCors(failed)

    s3Fetch.mockResolvedValueOnce(new Response(null, { status: 304 }))
    const notModified = await proxyS3Url(request, 'https://bucket.s3.example/x.pmtiles')
    expect(notModified.status).toBe(304)
    expectCors(notModified)

    s3Fetch.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2]), {
        headers: { 'Content-Length': '2', 'Content-Type': 'application/x-protobuf', ETag: '"abc"' },
      }),
    )
    const file = await proxyS3Url(request, 'https://bucket.s3.example/x.pmtiles')
    expect(file.status).toBe(200)
    expectCors(file)

    s3Fetch.mockRejectedValue(new Error('offline'))
    const offline = await proxyS3Url(request, 'https://bucket.s3.example/x.pmtiles')
    expect(offline.status).toBe(500)
    expectCors(offline)
  })

  test('S3: a short-lived error is retried', async () => {
    s3Fetch
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new Error('connection reset'))
      .mockResolvedValueOnce(new Response('ok'))
    const response = await proxyS3Url(request, 'https://bucket.s3.example/x.pmtiles')

    expect(response.status).toBe(200)
    expect(s3Fetch).toHaveBeenCalledTimes(3)
  })

  test('S3: a range request is signed for the bucket and stays partial', async () => {
    s3Fetch.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2]), { status: 206, headers: { 'Content-Length': '2' } }),
    )
    const response = await proxyS3Url(
      new Request('https://tilda-geo.de/api/uploads/x.pmtiles', {
        headers: { Range: 'bytes=0-1' },
      }),
      'https://bucket.s3.example/uploads/x.pmtiles',
    )

    const [signedUrl, init] = s3Fetch.mock.calls[0] ?? []
    expect(String(signedUrl)).toContain(
      'https://bucket.s3.eu-central-1.amazonaws.com/uploads/x.pmtiles?',
    )
    expect(String(signedUrl)).toContain('X-Amz-Signature=')
    expect(new Headers(init?.headers).get('range')).toBe('bytes=0-1')
    expect(response.status).toBe(206)
    expect(response.headers.get('Content-Length')).toBe('2')
    expect(await response.bytes()).toEqual(new Uint8Array([1, 2]))
  })

  test('S3 HEAD: only the metadata is asked for, no body, headers to check for a new version', async () => {
    s3Fetch.mockResolvedValueOnce(
      new Response(null, {
        headers: {
          'Content-Length': '2',
          'Content-Type': 'application/x-protobuf',
          ETag: '"abc"',
          'Last-Modified': 'Sun, 01 Nov 2026 10:00:00 GMT',
        },
      }),
    )
    const response = await proxyS3Url(
      new Request('https://tilda-geo.de/api/uploads/x.pmtiles', {
        method: 'HEAD',
        headers: { 'If-None-Match': '"old"', Range: 'bytes=0-1' },
      }),
      'https://bucket.s3.example/x.pmtiles',
    )

    const init = s3Fetch.mock.calls[0]?.[1]
    expect(init?.method).toBe('HEAD')
    expect(new Headers(init?.headers).get('if-none-match')).toBe('"old"')
    expect(new Headers(init?.headers).get('range')).toBeNull()
    expect(response.status).toBe(200)
    expect(response.body).toBeNull()
    expect(response.headers.get('ETag')).toBe('"abc"')
    expect(response.headers.get('Last-Modified')).toBe('Sun, 01 Nov 2026 10:00:00 GMT')
    expect(response.headers.get('Content-Length')).toBe('2')
    expectCors(response)
    expect(response.headers.get('Access-Control-Expose-Headers')).toContain('Last-Modified')
  })

  test('S3 HEAD: an unchanged file is 304 and a missing file keeps its status, both without a body', async () => {
    const headRequest = new Request('https://tilda-geo.de/api/uploads/x.pmtiles', {
      method: 'HEAD',
      headers: { 'If-None-Match': '"abc"' },
    })
    s3Fetch.mockResolvedValueOnce(new Response(null, { status: 304 }))
    const notModified = await proxyS3Url(headRequest, 'https://bucket.s3.example/x.pmtiles')
    expect(notModified.status).toBe(304)
    expect(notModified.body).toBeNull()
    expectCors(notModified)

    s3Fetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
    const missing = await proxyS3Url(headRequest, 'https://bucket.s3.example/x.pmtiles')
    expect(missing.status).toBe(404)
    expectCors(missing)
  })

  test('S3 HEAD of a GeoJSON: no Content-Length (a GET may send it compressed), geo+json type', async () => {
    s3Fetch.mockResolvedValueOnce(
      new Response(null, {
        headers: { 'Content-Length': '1000', 'Content-Type': 'binary/octet-stream', ETag: '"geo"' },
      }),
    )
    const response = await proxyS3Url(
      new Request('https://tilda-geo.de/api/uploads/x.geojson', { method: 'HEAD' }),
      'https://bucket.s3.example/x.geojson',
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/geo+json')
    expect(response.headers.get('Content-Length')).toBeNull()
    expect(response.headers.get('ETag')).toBe('"geo"')
  })

  test('external: fetch error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const response = await proxyExternalUrl(
      request,
      'https://example.com/x.geojson',
      60,
      'geojson',
      'proxy-cors-test-failing-fetch',
    )

    expect(response.status).toBe(500)
    expectCors(response)
  })

  test('external: error status of the source', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('no', { status: 404 })))
    const response = await proxyExternalUrl(
      request,
      'https://example.com/x.geojson',
      60,
      'geojson',
      'proxy-cors-test-not-found',
    )

    expect(response.status).toBe(404)
    expectCors(response)
  })
})
