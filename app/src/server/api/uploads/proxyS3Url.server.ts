import { getOptimalCompression } from '@/scripts/StaticDatasets/updateStaticDatasets/getOptimalCompression'
import { corsHeaders } from '@/server/api/util/cors'

const MAX_ATTEMPTS = 3
const RETRY_STATUS = new Set([429, 500, 502, 503, 504])

function errorResponse(status: number, statusText: string) {
  return Response.json({ source: 'S3', statusText }, { status, headers: corsHeaders })
}

/**
 * Asks S3 with a signed URL that only this server sees. A plain `fetch` passes `Range` (PMTiles partial
 * reads) and `If-None-Match` (304) on and streams the body; the Better Upload helpers do neither.
 */
async function fetchFromS3(request: Request, url: string) {
  const { hostname, pathname } = new URL(url)
  const method = request.method === 'HEAD' ? 'HEAD' : 'GET'
  const signedUrl = Bun.S3Client.presign(decodeURIComponent(pathname.substring(1)), {
    accessKeyId: process.env.S3_KEY,
    secretAccessKey: process.env.S3_SECRET,
    region: process.env.S3_REGION,
    bucket: hostname.split('.')[0],
    virtualHostedStyle: true,
    method,
    expiresIn: 60,
  })

  const headers = new Headers()
  const range = request.headers.get('range')
  // A HEAD answers with the size of the whole file.
  if (range && method === 'GET') headers.set('range', range)
  const ifNoneMatch = request.headers.get('if-none-match')
  if (ifNoneMatch) headers.set('if-none-match', ifNoneMatch)

  // S3 answers with a short-lived error now and then (e.g. 503 Slow Down) and expects a retry.
  for (let attempt = 1; ; attempt++) {
    const isLastAttempt = attempt === MAX_ATTEMPTS
    try {
      // `decompress: false`: a file stored with a Content-Encoding is passed on as it is.
      const response = await fetch(signedUrl, { method, headers, decompress: false })
      if (isLastAttempt || !RETRY_STATUS.has(response.status)) return response
      await response.body?.cancel()
    } catch (error) {
      if (isLastAttempt) throw error
    }
    await Bun.sleep(attempt * 100)
  }
}

/** The headers that GET and HEAD of a file have in common. */
function fileHeaders(file: Response, isGeojson: boolean) {
  const lastModified = file.headers.get('last-modified')
  return {
    ...corsHeaders,
    'Content-Type': isGeojson ? 'application/geo+json' : (file.headers.get('content-type') ?? ''),
    // Prevent MIME sniffing; the served Content-Type is partly upload-controlled (region logos).
    'X-Content-Type-Options': 'nosniff',
    ETag: file.headers.get('etag') ?? '', // S3 ETag for cache validation
    // 1 hour cache for both file types. The route makes it `private` for non-public uploads.
    'Cache-Control': 'public, max-age=3600, must-revalidate',
    ...(lastModified ? { 'Last-Modified': lastModified } : {}),
  }
}

/**
 * Proxies S3 URLs with optimal compression and caching headers.
 * See docs/Uploads.md for details.
 */
export async function proxyS3Url(request: Request, url: string, downloadFilename?: string) {
  let file: Response
  try {
    file = await fetchFromS3(request, url)
  } catch (error: unknown) {
    return errorResponse(500, error instanceof Error ? error.message : String(error))
  }

  if (file.status === 304) return new Response(null, { status: 304, headers: corsHeaders })
  if (!file.ok) return errorResponse(file.status, file.statusText)

  const isGeojson = url.endsWith('.geojson')
  const headers: Record<string, string> = fileHeaders(file, isGeojson)
  const contentLength = file.headers.get('content-length')

  // HEAD (e.g. an app checks for a new version by ETag / Last-Modified) must not transfer the file.
  if (request.method === 'HEAD') {
    // The size of the stored file; a GET of a GeoJSON may send it compressed.
    if (contentLength && !isGeojson) headers['Content-Length'] = contentLength
    return new Response(null, { status: 200, headers })
  }

  let body: BodyInit | null = file.body
  let contentEncoding = file.headers.get('content-encoding')
  headers['Content-Length'] = contentLength ?? '0'

  const acceptEncoding = request.headers.get('accept-encoding')
  if (isGeojson && (acceptEncoding?.includes('gzip') || acceptEncoding?.includes('br'))) {
    const optimal = getOptimalCompression(await file.text(), acceptEncoding)
    body = optimal.compressed
    contentEncoding = optimal.contentEncoding
    headers['Content-Length'] = String(optimal.compressed.length)
  }

  if (contentEncoding && contentEncoding !== 'identity') {
    headers['Content-Encoding'] = contentEncoding
  }

  // Add download header if filename is provided
  if (downloadFilename) {
    headers['Content-Disposition'] = `attachment; filename="${downloadFilename}"`
  }

  return new Response(body, { status: file.status, headers })
}
