import { gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { uploadChallengeTasks } from './uploadChallengeTasks'

const summary = { created: 1, updated: 2, unchanged: 3, reopened: 0, closed: 4, open_tasks: 6 }
const noSleep = vi.fn(async () => {})

describe('uploadChallengeTasks', () => {
  it('PUTs gzipped NDJSON with the bearer token and returns the summary', async () => {
    const fetchMock = vi.fn(async () => Response.json(summary))
    const result = await uploadChallengeTasks(42, 'a\nb', 'mrt_x', {
      fetch: fetchMock,
      sleep: noSleep,
    })
    expect(result).toEqual({ kind: 'ok', summary })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://maproulette.org/api/v3/challenges/42/tasks')
    expect(init.method).toBe('PUT')
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer mrt_x',
      'Content-Type': 'application/x-ndjson',
      'Content-Encoding': 'gzip',
    })
    expect(gunzipSync(init.body as Uint8Array).toString()).toBe('a\nb')
  })

  it('retries a busy server after Retry-After', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503, headers: { 'Retry-After': '2' } }))
      .mockResolvedValueOnce(Response.json(summary))
    const sleep = vi.fn(async () => {})
    const result = await uploadChallengeTasks(42, 'a', 'mrt_x', { fetch: fetchMock, sleep })
    expect(result.kind).toBe('ok')
    expect(sleep).toHaveBeenCalledWith(2000)
  })

  it('retries a timed-out body and caps Retry-After at 5 minutes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('slow', { status: 408, headers: { 'Retry-After': '3600' } }),
      )
      .mockResolvedValueOnce(Response.json(summary))
    const sleep = vi.fn(async () => {})
    const result = await uploadChallengeTasks(42, 'a', 'mrt_x', { fetch: fetchMock, sleep })
    expect(result.kind).toBe('ok')
    expect(sleep).toHaveBeenCalledWith(300_000)
  })

  it('returns ok with the raw body when a successful response has an unexpected shape', async () => {
    const result = await uploadChallengeTasks(42, 'a', 'mrt_x', {
      fetch: vi.fn(async () => new Response('done')),
      sleep: noSleep,
    })
    expect(result).toEqual({ kind: 'ok', summary: 'done' })
  })

  it('reports 401 as unauthorized and 409 as failed without retrying', async () => {
    const unauthorized = await uploadChallengeTasks(42, 'a', 'mrt_x', {
      fetch: vi.fn(async () => new Response('no', { status: 401 })),
      sleep: noSleep,
    })
    expect(unauthorized.kind).toBe('unauthorized')

    const fetchMock = vi.fn(async () => new Response('cooperative', { status: 409 }))
    const conflict = await uploadChallengeTasks(42, 'a', 'mrt_x', {
      fetch: fetchMock,
      sleep: noSleep,
    })
    expect(conflict).toEqual({ kind: 'failed', status: 409, detail: 'cooperative' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
