const GEOFABRIK_COOKIE_API = 'https://osm-internal.download.geofabrik.de/get_cookie'
const OSM_URL = 'https://www.openstreetmap.org'
/**
 * Permissions of the OSM account that we allow Geofabrik without asking. Both only read.
 * - `read_prefs`: Geofabrik's server asks for this one (2026-12).
 * - `openid`: the next version of the server asks for this one instead; it is in Geofabrik's repo, but not live yet.
 *
 * TODO: Remove `read_prefs` once Geofabrik's login URL has `scope=openid`.
 */
const ALLOWED_SCOPES = ['read_prefs', 'openid']

/**
 * `fetch` that reads the whole answer and returns redirects instead of following them.
 * Bun's own errors contain the URL, which can hold the login code. Only their message is passed on.
 */
async function request(url: string, init?: RequestInit) {
  try {
    const response = await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    })
    const { status, ok, headers } = response
    return { status, ok, headers, body: await response.text() }
  } catch (error) {
    const { origin, pathname } = new URL(url)
    const message = error instanceof Error ? error.message : 'unknown error'
    throw new Error(`Geofabrik login: No answer from ${origin}${pathname} (${message})`)
  }
}

type Answer = Awaited<ReturnType<typeof request>>

/** `request` that keeps cookies between requests. */
function createSession() {
  const cookies = new Map<string, string>()

  return async (url: string, form?: Record<string, string>) => {
    const response = await request(url, {
      method: form ? 'POST' : 'GET',
      body: form && new URLSearchParams(form),
      headers: { Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; ') },
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = cookie.match(/^([^=;]+)=([^;]*)/) ?? []
      if (name) cookies.set(name, value ?? '')
    }
    return response
  }
}

/** The hidden fields (name, value) of each form on the page that posts to `action`. */
function readForms(page: Answer, action: string) {
  const forms: Record<string, string>[] = []
  new HTMLRewriter()
    .on(`form[action="${action}"]`, { element: () => void forms.push({}) })
    .on(`form[action="${action}"] input[type="hidden"][name]`, {
      element: (input) => {
        const form = forms.at(-1)
        if (form) form[input.getAttribute('name') ?? ''] = input.getAttribute('value') ?? ''
      },
    })
    .transform(page.body)
  return forms
}

function fail(step: string, response: Answer): never {
  throw new Error(`Geofabrik login: ${step} (HTTP ${response.status})`)
}

const redirectsTo = (response: Answer, url: string) =>
  response.headers.get('Location')?.startsWith(url) ?? false

function parseAuthorizationUrl(json: string) {
  try {
    return (JSON.parse(json) as { authorization_url?: string } | null)?.authorization_url
  } catch {
    return undefined // for example an HTML error page
  }
}

async function getAuthorizationUrl() {
  const response = await request(`${GEOFABRIK_COOKIE_API}?action=get_authorization_url`, {
    method: 'POST',
  })
  const url = parseAuthorizationUrl(response.body)
  if (!url?.startsWith(`${OSM_URL}/`)) {
    fail('Geofabrik did not send a login URL of openstreetmap.org', response)
  }
  return url
}

/**
 * Log in at Geofabrik with an OSM account, like a person in the browser.
 * OSM has no login for programs: it only issues a code to a logged in browser session,
 * and Geofabrik swaps this code for a cookie that is valid for about two days.
 * @returns the cookie as `name=value`
 * @see https://github.com/geofabrik/sendfile_osm_oauth_protector/blob/master/doc/client.md
 */
export async function geofabrikLogin(username: string, password: string) {
  const authorizationUrl = await getAuthorizationUrl()

  const osm = createSession()
  const loginPage = await osm(`${OSM_URL}/login?cookie_test=true`)
  const [loginForm] = readForms(loginPage, '/login')
  if (!loginForm) fail('No login form on openstreetmap.org', loginPage)
  const login = await osm(`${OSM_URL}/login`, { ...loginForm, username, password })
  if (redirectsTo(login, `${OSM_URL}/login`)) {
    fail('openstreetmap.org rejected the login, check user and password', login)
  }
  if (login.status !== 302) fail('Unexpected answer of openstreetmap.org to the login', login)

  // OSM redirects right away when the account has already allowed access for Geofabrik.
  let authorization = await osm(authorizationUrl)
  if (redirectsTo(authorization, `${OSM_URL}/login`)) {
    fail('Not logged in at openstreetmap.org, check the account in the browser', authorization)
  }
  if (authorization.status === 200) {
    const forms = readForms(authorization, '/oauth2/authorize')
    const allowForm = forms.find((form) => !form._method) // the form to deny has `_method=delete`
    if (!allowForm?.scope) fail('No form to allow access on openstreetmap.org', authorization)
    if (!allowForm.scope.split(' ').every((scope) => ALLOWED_SCOPES.includes(scope))) {
      fail(`Geofabrik asks for new permissions: ${allowForm.scope}`, authorization)
    }
    authorization = await osm(`${OSM_URL}/oauth2/authorize`, allowForm)
  }
  const callbackUrl = authorization.headers.get('Location')
  if (!callbackUrl?.startsWith(`${GEOFABRIK_COOKIE_API}?`)) {
    fail('openstreetmap.org did not allow access', authorization)
  }

  const result = await request(`${callbackUrl}&format=http`)
  // `name=value; expires=…; Path=/`
  const cookie = result.body.match(/^[\w-]+=[^;\s]+(?=;|\s*$)/)?.[0]
  if (!result.ok || !cookie) fail('Geofabrik sent no cookie', result)
  return cookie
}
