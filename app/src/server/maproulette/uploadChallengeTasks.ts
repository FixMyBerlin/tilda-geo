import { gzipSync } from 'node:zlib'
import { z } from 'zod'

// https://maproulette.org/api/v3/openapi.json (`PUT /challenges/{id}/tasks`)
const uploadSummarySchema = z.object({
  created: z.number(),
  updated: z.number(),
  unchanged: z.number(),
  reopened: z.number(),
  closed: z.number(),
  open_tasks: z.number(),
})
type UploadSummary = z.infer<typeof uploadSummarySchema>

type UploadResult =
  | { kind: 'ok'; summary: UploadSummary | string }
  | { kind: 'unauthorized'; detail: string }
  | { kind: 'failed'; status: number; detail: string }

const MAX_ATTEMPTS = 3
const DEFAULT_RETRY_AFTER_S = 30
const MAX_RETRY_AFTER_S = 300

type Deps = {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  sleep: (ms: number) => Promise<unknown>
}
const defaultDeps: Deps = {
  fetch: (url, init) => fetch(url, init),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}

/**
 * Replaces the tasks of a challenge with the uploaded features (matched by feature id).
 * New ids become tasks, changed tasks keep their status, open tasks missing from the upload get closed.
 */
export async function uploadChallengeTasks(
  challengeId: number,
  ndjson: string,
  token: string,
  deps: Deps = defaultDeps,
) {
  const url = `https://maproulette.org/api/v3/challenges/${challengeId}/tasks`
  const body = gzipSync(ndjson)

  for (let attempt = 1; ; attempt++) {
    let response: Response
    try {
      response = await deps.fetch(url, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/x-ndjson',
          'Content-Encoding': 'gzip',
          Accept: 'application/json',
        },
        body,
      })
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS) {
        return { kind: 'failed', status: 0, detail: String(error) } satisfies UploadResult
      }
      await deps.sleep(DEFAULT_RETRY_AFTER_S * 1000)
      continue
    }

    if (response.ok) {
      // The upload is applied at this point. API v3 is still unstable, so an unexpected body is logged, not thrown.
      const text = await response.text()
      let json: unknown = null
      try {
        json = JSON.parse(text)
      } catch {}
      const parsed = uploadSummarySchema.safeParse(json)
      return { kind: 'ok', summary: parsed.success ? parsed.data : text } satisfies UploadResult
    }

    const detail = await response.text()
    if (response.status === 401) {
      return { kind: 'unauthorized', detail } satisfies UploadResult
    }
    const retryable = [408, 502, 503, 504].includes(response.status)
    if (retryable && attempt < MAX_ATTEMPTS) {
      const retryAfterS = Number(response.headers.get('Retry-After')) || DEFAULT_RETRY_AFTER_S
      await deps.sleep(Math.min(retryAfterS, MAX_RETRY_AFTER_S) * 1000)
      continue
    }
    return { kind: 'failed', status: response.status, detail } satisfies UploadResult
  }
}
