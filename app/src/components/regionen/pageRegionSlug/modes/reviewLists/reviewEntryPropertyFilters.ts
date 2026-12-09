import {
  isPropertyFilterNumber,
  propertyFilterText,
} from '../propertyFilter/propertyFilterCondition'

/**
 * Which entry properties (`data`, all values are strings) a review list offers as filters, and how.
 * Nothing is configured: the keys and their kind come from the entries of the list. The kinds are
 * those of the map filter, the conditions and the matching are shared (`propertyFilter/`).
 *
 * - `enum`: up to `MAX_ENUM_VALUES` distinct values that repeat, checkboxes. A missing property
 *   counts as `''`.
 * - `number`: every value is a number (also `"507.6"`) and there are more distinct values, from/to.
 *
 * Other keys (text ids, links, free text) and a value that is the same everywhere are not offered;
 * the search covers them. Numeric ids (e.g. `osm_ids` of one way) do get a range: they cannot be
 * told from measures like `laenge_m` without a configuration. Unlike the static datasets (number first, up to 30 values), few numbers stay
 * checkboxes here: `prioritaet` 1–3 reads better as three checkboxes than as a range.
 */
export type ReviewPropertyFilterKey =
  | { key: string; kind: 'enum'; values: string[] }
  | { key: string; kind: 'number'; range: { min: number; max: number } }

const MAX_ENUM_VALUES = 12

const compareValues = (a: string, b: string) =>
  a.localeCompare(b, 'de', { numeric: true, sensitivity: 'base' })

export const deriveReviewPropertyFilterKeys = (
  datas: (Record<string, string> | undefined)[],
): ReviewPropertyFilterKey[] => {
  const keys = new Set<string>()
  for (const data of datas) for (const key of Object.keys(data ?? {})) keys.add(key)

  const result: ReviewPropertyFilterKey[] = []
  for (const key of keys) {
    const values = datas.map((data) => propertyFilterText(data?.[key]))
    const nonEmpty = values.filter(Boolean)
    const distinct = new Set(nonEmpty)
    if (distinct.size === 0) continue
    // One value everywhere filters nothing.
    if (distinct.size === 1 && nonEmpty.length === values.length) continue

    // Values must repeat, so ids and free text of small lists stay with the search.
    if (distinct.size <= MAX_ENUM_VALUES && distinct.size < nonEmpty.length) {
      const withEmpty = values.includes('') ? ['', ...distinct] : [...distinct]
      result.push({ key, kind: 'enum', values: withEmpty.sort(compareValues) })
      continue
    }
    if ([...distinct].every(isPropertyFilterNumber)) {
      const numbers = [...distinct].map(Number)
      result.push({
        key,
        kind: 'number',
        range: { min: Math.min(...numbers), max: Math.max(...numbers) },
      })
    }
  }
  return result
}
