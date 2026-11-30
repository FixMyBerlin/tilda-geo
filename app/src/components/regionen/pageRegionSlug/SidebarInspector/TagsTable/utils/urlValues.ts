const MAX_LABEL_LENGTH = 40
const MAX_SEGMENT_LENGTH = 24
const ELLIPSIS = '…'

const parseHttpUrl = (value: string) => {
  // Whitespace means text around or inside the URL, which we keep as text.
  if (!/^https?:\/\/\S+$/i.test(value)) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname) return null
    return url
  } catch {
    return null
  }
}

/**
 * Returns the URLs when the whole value is one `http(s)` URL or a `;`-separated list of them.
 * Any other value (text with a URL inside, `mailto:`, `javascript:`, …) returns `null`.
 */
export const parseUrlListValue = (value: string) => {
  const parts = value
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
  if (!parts.length) return null

  const urls = parts.map(parseHttpUrl)
  if (urls.some((url) => url === null)) return null
  return urls.map((url) => url!.href)
}

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const truncateMiddle = (value: string, maxLength: number) => {
  if (value.length <= maxLength) return value
  const keepEnd = Math.floor((maxLength - 1) / 2)
  const keepStart = maxLength - 1 - keepEnd
  return `${value.slice(0, keepStart)}${ELLIPSIS}${value.slice(-keepEnd)}`
}

/**
 * Short, readable link text: no scheme, no `www.`, no trailing slash.
 * Long URLs keep the host and shorten the path; a dropped query or hash shows as `…`.
 */
export const shortUrlLabel = (href: string) => {
  const url = new URL(href)
  const host = url.hostname.replace(/^www\./i, '')
  const path = safeDecode(url.pathname).replace(/\/+$/, '')
  const rest = safeDecode(`${url.search}${url.hash}`)

  const full = `${host}${path}${rest}`
  if (full.length <= MAX_LABEL_LENGTH) return full

  const restMarker = rest ? ELLIPSIS : ''
  const hostAndPath = `${host}${path}`
  if (hostAndPath.length + restMarker.length <= MAX_LABEL_LENGTH) {
    return `${hostAndPath}${restMarker}`
  }

  const segments = path.split('/').filter(Boolean)
  if (!segments.length) return `${host}${restMarker}`
  const lastSegment = truncateMiddle(segments.at(-1) ?? '', MAX_SEGMENT_LENGTH)
  const pathPrefix = segments.length > 1 ? `/${ELLIPSIS}/` : '/'
  return `${host}${pathPrefix}${lastSegment}${restMarker}`
}
