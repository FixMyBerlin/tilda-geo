import { z } from 'zod'

const valuesConditionSchema = z.array(z.string())
export const rangeConditionSchema = z.strictObject({
  min: z.number().optional(),
  max: z.number().optional(),
})
const textConditionSchema = z.strictObject({ q: z.string() })

/**
 * A filter condition on one property of a feature, as stored in the URL. Shared by the review list
 * filters (`review` param, `by`) and the map filter (`filter` param, `mapFilter/`):
 *
 * - values (`string[]`): the property is one of them (OR)
 * - `{ min?, max? }`: the property is a number in the range, ends included
 * - `{ q }`: the property contains the text, ignoring case
 *
 * All conditions of a filter must match (AND). A missing property is the empty value `''`.
 */
const zodPropertyFilterCondition = z.union([
  valuesConditionSchema,
  rangeConditionSchema,
  textConditionSchema,
])

export type PropertyFilterCondition = z.infer<typeof zodPropertyFilterCondition>

/**
 * Conditions by property key. A condition that does not parse is dropped on its own, so a stale
 * link keeps the others.
 */
export const zodPropertyFilterConditions = z
  .record(z.string(), zodPropertyFilterCondition.optional().catch(undefined))
  .transform((conditions) =>
    Object.fromEntries(
      Object.entries(conditions).filter(
        (entry): entry is [string, PropertyFilterCondition] => entry[1] !== undefined,
      ),
    ),
  )

export type PropertyFilterConditions = z.infer<typeof zodPropertyFilterConditions>

export type PropertyFilterRange = z.infer<typeof rangeConditionSchema>

/** A condition tagged with its kind. */
export const classifyCondition = (condition: PropertyFilterCondition) => {
  if (Array.isArray(condition)) return { kind: 'values' as const, values: condition }
  if ('q' in condition) return { kind: 'text' as const, q: condition.q }
  return { kind: 'range' as const, range: condition }
}

/**
 * Plain numbers only, also as a string like `"507.6"`; `"1,5"` or `"2 m"` are text. The SQL of the
 * map filter uses its `.source`, which Postgres reads the same.
 */
export const PROPERTY_FILTER_NUMBER_PATTERN = /^-?\d+(\.\d+)?$/

export const isPropertyFilterNumber = (text: string) => PROPERTY_FILTER_NUMBER_PATTERN.test(text)

/** Drops the floating point noise of a product like `0.1 * 3`. */
export const withoutFloatNoise = (value: number) => Number(value.toPrecision(12))

/** `value` rounded (`Math.floor`, `Math.ceil`) onto the grid of `step`. */
export const roundToStep = (round: (value: number) => number, value: number, step: number) =>
  withoutFloatNoise(round(withoutFloatNoise(value / step)) * step)

/** A property as the text that is compared: trimmed, a missing property is `''`. */
export const propertyFilterText = (value: unknown) =>
  value === null || value === undefined ? '' : String(value).trim()

/** What separates the items of a list property like `"Berlin-Dresden; Spreeradweg"`. */
export const PROPERTY_FILTER_LIST_SEPARATOR = ';'

/** The items of a list property (see `propertyFilterText`): split at `;`, trimmed, none empty. */
export const propertyFilterListItems = (text: string) =>
  text
    .split(PROPERTY_FILTER_LIST_SEPARATOR)
    .map((item) => item.trim())
    .filter((item) => item !== '')

/** The checked values of a condition (none for a range or a text condition). */
export const conditionValues = (condition: PropertyFilterCondition | undefined) => {
  const classified = condition === undefined ? undefined : classifyCondition(condition)
  return classified?.kind === 'values' ? classified.values : []
}

export const conditionRange = (condition: PropertyFilterCondition | undefined) => {
  const classified = condition === undefined ? undefined : classifyCondition(condition)
  return classified?.kind === 'range' ? classified.range : ({} satisfies PropertyFilterRange)
}

/** Checked values as a condition; none is `undefined`. */
export const valuesCondition = (values: string[]) => (values.length > 0 ? values : undefined)

export const rangeCondition = (range: PropertyFilterRange) =>
  range.min === undefined && range.max === undefined ? undefined : range

export const toggleValue = (values: string[], value: string) =>
  values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value]

const isEmptyCondition = (condition: PropertyFilterCondition) => {
  const classified = classifyCondition(condition)
  switch (classified.kind) {
    case 'values':
      return classified.values.length === 0
    case 'text':
      return classified.q.trim() === ''
    case 'range':
      return classified.range.min === undefined && classified.range.max === undefined
  }
}

/** Drops empty conditions; `undefined` when none is left. */
export const compactPropertyFilterConditions = (
  conditions: PropertyFilterConditions | undefined,
) => {
  const entries = Object.entries(conditions ?? {}).filter(
    ([, condition]) => !isEmptyCondition(condition),
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

/** Whether a property (see `propertyFilterText`) matches one condition. */
export const matchesPropertyFilterCondition = (
  text: string,
  condition: PropertyFilterCondition,
) => {
  const classified = classifyCondition(condition)
  switch (classified.kind) {
    case 'values':
      return classified.values.length === 0 || classified.values.includes(text)
    case 'text':
      return text.toLowerCase().includes(classified.q.trim().toLowerCase())
    case 'range': {
      if (!isPropertyFilterNumber(text)) return false
      const number = Number(text)
      const { min, max } = classified.range
      return (min === undefined || number >= min) && (max === undefined || number <= max)
    }
  }
}

/** Whether the properties of a feature match all conditions. */
export const matchesPropertyFilterConditions = (
  properties: Record<string, unknown> | undefined,
  conditions: PropertyFilterConditions | undefined,
) =>
  Object.entries(conditions ?? {}).every(([key, condition]) =>
    matchesPropertyFilterCondition(propertyFilterText(properties?.[key]), condition),
  )

/** Label of the empty value; the same as the map filter. */
export const propertyFilterMissingLabel = 'Ohne Angabe'

export const formatPropertyFilterNumber = (value: number) => value.toLocaleString('de-DE')

type SummaryOptions = {
  valueLabel?: (value: string) => string
  formatNumber?: (value: number) => string
}

const defaultValueLabel = (value: string) => (value === '' ? propertyFilterMissingLabel : value)

/**
 * The text of a condition on a filter button or chip: `Alle`, `1, 2`, `2 – 5`, `ab 2`, `bis 5`,
 * `enthält „haupt“`. The map filter passes its own value labels and number format (with units).
 */
export const propertyFilterConditionSummary = (
  condition: PropertyFilterCondition | undefined,
  {
    valueLabel = defaultValueLabel,
    formatNumber = formatPropertyFilterNumber,
  }: SummaryOptions = {},
) => {
  if (condition === undefined) return 'Alle'
  const classified = classifyCondition(condition)
  switch (classified.kind) {
    case 'values':
      return classified.values.length === 0 ? 'Alle' : classified.values.map(valueLabel).join(', ')
    case 'text':
      return `enthält „${classified.q.trim()}“`
    case 'range': {
      const { min, max } = classified.range
      if (min !== undefined && max !== undefined)
        return `${formatNumber(min)} – ${formatNumber(max)}`
      if (min !== undefined) return `ab ${formatNumber(min)}`
      if (max !== undefined) return `bis ${formatNumber(max)}`
      return 'Alle'
    }
  }
}
