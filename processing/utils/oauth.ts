import { geofabrikLogin } from './geofabrikLogin'
import { params } from './parameters'

export type OAuthCookieCheck = { isValid: true; httpCookie: string } | null

/**
 * Get a fresh Geofabrik OAuth cookie.
 * Returns null without credentials: `PROCESS_GEOFABRIK_DOWNLOAD_URL` is then used as given.
 * Throws when the login fails; `steps/download.ts` then continues with the existing file.
 */
export async function ensureOAuthReady() {
  if (!(params.osmUsername && params.osmPassword)) {
    console.log('Geofabrik OAuth: ⏩ OAuth disabled (no credentials)')
    return null
  }

  const httpCookie = await geofabrikLogin(params.osmUsername, params.osmPassword)
  console.log('Geofabrik OAuth: OAuth is ready with fresh cookie')
  return { isValid: true, httpCookie } as const
}

/**
 * Get headers for HTTP requests, including OAuth cookie if enabled
 */
export function getAuthHeaders(httpCookie: string | undefined) {
  const headers: Record<string, string> = {}

  if (httpCookie) {
    headers.Cookie = httpCookie
  }

  return headers
}
