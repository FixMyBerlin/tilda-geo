import { signsToTrafficSignTagValue, trafficSignTagToSigns } from '@osm-traffic-signs/converter'

const countryPrefix = 'DE'

/**
 * The sign parts of a `traffic_sign` value in order, without `DE:` prefixes,
 * spaces and empty parts. The `,`/`;` separators are ignored.
 */
const signParts = (value: string) =>
  value
    .split(/[,;]/)
    .map((part) => part.replaceAll(' ', '').replace(/^DE:/, ''))
    .filter(Boolean)

/**
 * The canonical `traffic_sign` value for a raw value, or `undefined` when
 * there is nothing to change or no safe suggestion.
 *
 * Safe means the suggestion keeps every sign part of the raw value in the
 * same order and only changes separators, `DE:` prefixes, spaces and empty parts.
 * This guards against converter changes that drop or rewrite a value,
 * e.g. `DE:437[A];437[B]` where both bracket values become `B`.
 */
export const suggestTrafficSignFix = (raw: string | undefined) => {
  if (!raw) return undefined

  const suggestion = signsToTrafficSignTagValue(
    trafficSignTagToSigns(raw, countryPrefix),
    countryPrefix,
  )
  if (!suggestion || suggestion === raw) return undefined

  const rawParts = signParts(raw)
  const suggestionParts = signParts(suggestion)
  const keepsAllParts =
    rawParts.length === suggestionParts.length &&
    rawParts.every((part, index) => part === suggestionParts[index])
  if (!keepsAllParts) return undefined

  return suggestion
}

/**
 * MapRoulette cooperative work (tag fix) with the canonical values of all raw
 * `traffic_sign*` tags that have a safe suggestion, or `undefined` if none has.
 * Format: https://learn.maproulette.org/en-US/documentation/creating-cooperative-challenges/
 */
export const trafficSignTagFix = (
  osmIdentifier: string,
  rawTags: Record<string, string> | null | undefined,
) => {
  const setTags = Object.fromEntries(
    Object.entries(rawTags ?? {}).flatMap(([key, raw]) => {
      const suggestion = suggestTrafficSignFix(raw)
      return suggestion ? [[key, suggestion]] : []
    }),
  )
  if (Object.keys(setTags).length === 0) return undefined

  return {
    meta: { version: 2, type: 1 },
    operations: [
      {
        operationType: 'modifyElement',
        data: {
          id: osmIdentifier,
          operations: [{ operation: 'setTags', data: setTags }],
        },
      },
    ],
  }
}
