import type { ExpressionSpecification } from 'maplibre-gl'
import {
  classifyCondition,
  matchesPropertyFilterCondition,
  PROPERTY_FILTER_LIST_SEPARATOR,
  type PropertyFilterConditions,
  propertyFilterListItems,
  propertyFilterText,
} from '../modes/propertyFilter/propertyFilterCondition'
import { type MapFilterKey, withSubKeys } from './mapFilterKeys'
import { mapFilterMissingValue, mapFilterOtherValue } from './mapFilterParam'

/**
 * One condition on one tag, checked and ready to evaluate. The map (`mapFilterExpression`), the
 * count on the server (`mapFilterSql.server.ts`) and `mapFilterMatches` are built from the same
 * list, so they select the same features.
 */
export type MapFilterCondition =
  | {
      kind: 'values'
      key: string
      /** The values that match; `''` is a missing tag. */
      values: string[]
      /** Also matches every value that is neither missing nor one of `documented`. */
      other: boolean
      documented: string[]
    }
  /** `values` are items of the tag (`propertyFilterListItems`); `''` is a missing tag. */
  | { kind: 'list'; key: string; values: string[] }
  | { kind: 'range'; key: string; min?: number; max?: number }
  /** `q` as typed; compared without its outer spaces and whatever the case (`mapFilterNeedle`). */
  | { kind: 'text'; key: string; q: string }
  /** `values` are whole entries of an id list (`mapFilterIdNeedles`). */
  | { kind: 'ids'; key: string; values: string[] }

export const mapFilterNeedle = (q: string) => q.trim().toLowerCase()

/** All tags of a dataset by their key, sub-keys included. */
export const mapFilterKeyIndex = (keys: MapFilterKey[]) =>
  new Map(keys.flatMap(withSubKeys).map((entry) => [entry.key, entry]))

/** A tag as the text the map compares; a missing tag is `''`. */
export const tagTextExpression = (key: string) =>
  ['to-string', ['coalesce', ['get', key], '']] satisfies ExpressionSpecification

/**
 * The conditions of a dataset from its URL param. A condition on an unknown tag, or one of a
 * shape the tag does not take, is dropped: a stale or hand-written link must not hide everything.
 */
export const mapFilterConditions = (
  keyIndex: Map<string, MapFilterKey>,
  param: PropertyFilterConditions | undefined,
) => {
  const conditions: MapFilterCondition[] = []
  for (const [key, raw] of Object.entries(param ?? {})) {
    const filterKey = keyIndex.get(key)
    if (!filterKey) continue
    const condition = classifyCondition(raw)
    switch (filterKey.kind) {
      case 'enum':
      case 'mixed': {
        if (condition.kind !== 'values') break
        const other = filterKey.kind === 'mixed' && condition.values.includes(mapFilterOtherValue)
        const documented = filterKey.values.map((entry) => entry.value)
        const values = [...new Set(condition.values)].filter(
          (value) => value === mapFilterMissingValue || documented.includes(value),
        )
        if (values.length > 0 || other) {
          conditions.push({ kind: 'values', key, values, other, documented })
        }
        break
      }
      case 'list': {
        if (condition.kind !== 'values') break
        const items = filterKey.values.map((entry) => entry.value)
        const values = [...new Set(condition.values)].filter(
          (value) => value === mapFilterMissingValue || items.includes(value),
        )
        if (values.length > 0) conditions.push({ kind: 'list', key, values })
        break
      }
      case 'ids': {
        if (condition.kind !== 'values') break
        const values = [...new Set(condition.values)].filter((value) => value !== '')
        if (values.length > 0) conditions.push({ kind: 'ids', key, values })
        break
      }
      case 'text':
        if (condition.kind !== 'text' || condition.q.trim() === '') break
        conditions.push({ kind: 'text', key, q: condition.q })
        break
      case 'number': {
        if (condition.kind !== 'range') break
        const { min, max } = condition.range
        if (min === undefined && max === undefined) break
        conditions.push({ kind: 'range', key, min, max })
        break
      }
    }
  }
  return conditions
}

const matchesCondition = (condition: MapFilterCondition, tags: Record<string, unknown>) => {
  const text = propertyFilterText(tags[condition.key])
  switch (condition.kind) {
    case 'values':
      return (
        condition.values.includes(text) ||
        (condition.other && text !== '' && !condition.documented.includes(text))
      )
    case 'list':
      return (text === '' ? [text] : propertyFilterListItems(text)).some((item) =>
        condition.values.includes(item),
      )
    case 'text':
      return matchesPropertyFilterCondition(text, { q: condition.q })
    case 'range':
      return matchesPropertyFilterCondition(text, { min: condition.min, max: condition.max })
    case 'ids':
      return condition.values.some((value) =>
        mapFilterIdNeedles(value).some((needle) => `;${text};`.includes(needle)),
      )
  }
}

/**
 * The conditions a feature does not match. "Other" is the map filter's own; the rest is the rule of
 * the review list filters.
 */
export const mapFilterFailedConditions = (
  conditions: MapFilterCondition[],
  tags: Record<string, unknown>,
) => conditions.filter((condition) => !matchesCondition(condition, tags))

/** Whether a feature matches all conditions. The reference for map and server. */
export const mapFilterMatches = (conditions: MapFilterCondition[], tags: Record<string, unknown>) =>
  mapFilterFailedConditions(conditions, tags).length === 0

const ID_SEPARATORS = [';', ',', ':']

/**
 * An id list holds entries separated by `;`, `,` or `:`, like `route_relations`
 * (`bicycle:2788485,12138805;radnetz_berlin:Vorrangnetz`) or a single feature `id`. A value
 * matches when it stands between two separators in `;<tag>;`, so `278848` does not match
 * `2788485`; a value with a `:` (`radnetz_berlin:Vorrangnetz`) matches as a whole group.
 */
export const mapFilterIdNeedles = (value: string) =>
  ID_SEPARATORS.flatMap((before) => ID_SEPARATORS.map((after) => `${before}${value}${after}`))

// Far outside of every tag; what `to-number` returns for a value that is no number, so the
// comparison fails.
const NOT_A_NUMBER_LOW = -1e300
const NOT_A_NUMBER_HIGH = 1e300

/**
 * A list tag has an item when `;<item>;` is in `;<tag>;`. MapLibre cannot split or trim, so the
 * item is looked for with and without one space on either side: `"a; b"` and `"a ;b"` match.
 */
const listExpression = (text: ExpressionSpecification, values: string[]) => {
  const separator = PROPERTY_FILTER_LIST_SEPARATOR
  const padded: ExpressionSpecification = ['concat', separator, text, separator]
  const items = values.filter((value) => value !== mapFilterMissingValue)
  const parts: ExpressionSpecification[] = items.flatMap((item) =>
    ['', ' '].flatMap((before) =>
      ['', ' '].map(
        (after) =>
          [
            'in',
            `${separator}${before}${item}${after}${separator}`,
            padded,
          ] satisfies ExpressionSpecification,
      ),
    ),
  )
  if (values.includes(mapFilterMissingValue)) parts.push(['==', text, ''])
  return ['any', ...parts] satisfies ExpressionSpecification
}

const conditionExpression = (condition: MapFilterCondition) => {
  const text = tagTextExpression(condition.key)
  switch (condition.kind) {
    case 'values': {
      const listed: ExpressionSpecification = ['in', text, ['literal', condition.values]]
      if (!condition.other) return listed
      const other: ExpressionSpecification = [
        'all',
        ['!=', text, ''],
        ['!', ['in', text, ['literal', condition.documented]]],
      ]
      return condition.values.length > 0
        ? (['any', listed, other] satisfies ExpressionSpecification)
        : other
    }
    case 'list':
      return listExpression(text, condition.values)
    case 'ids': {
      const padded: ExpressionSpecification = ['concat', ';', text, ';']
      return [
        'any',
        ...condition.values.flatMap((value) =>
          mapFilterIdNeedles(value).map(
            (needle) => ['in', needle, padded] satisfies ExpressionSpecification,
          ),
        ),
      ] satisfies ExpressionSpecification
    }
    case 'text':
      return [
        'in',
        mapFilterNeedle(condition.q),
        ['downcase', text],
      ] satisfies ExpressionSpecification
    case 'range': {
      // `to-number` turns a missing tag into 0, so it is ruled out first.
      const parts: ExpressionSpecification[] = [['!=', text, '']]
      if (condition.min !== undefined) {
        parts.push(['>=', ['to-number', ['get', condition.key], NOT_A_NUMBER_LOW], condition.min])
      }
      if (condition.max !== undefined) {
        parts.push(['<=', ['to-number', ['get', condition.key], NOT_A_NUMBER_HIGH], condition.max])
      }
      return ['all', ...parts] satisfies ExpressionSpecification
    }
  }
}

/** The conditions as a MapLibre expression; `true` where nothing narrows the dataset. */
export const mapFilterExpression = (conditions: MapFilterCondition[]) => {
  if (conditions.length === 0) return true
  return ['all', ...conditions.map(conditionExpression)] satisfies ExpressionSpecification
}
