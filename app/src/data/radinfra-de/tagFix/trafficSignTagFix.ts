import { validateTrafficSignValue } from '@osm-traffic-signs/converter'

// Same characters as the processing `sanitize_string`: control characters and tag brackets.
// The suggestion is published as a MapRoulette tag fix, so a value with them gets none at all.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const unsafeCharacters = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/

/**
 * The corrected values of all raw `traffic_sign*` tags that have one.
 * Only `safe` findings of the converter are applied: they never drop a sign part
 * and never change which sign is meant. Tags without a suggestion are left out.
 */
export const trafficSignSetTags = (rawTags: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(rawTags).flatMap(([key, raw]) => {
      const { suggestion } = validateTrafficSignValue(raw, 'DE')
      if (!suggestion || unsafeCharacters.test(suggestion)) return []
      return [[key, suggestion]]
    }),
  )
