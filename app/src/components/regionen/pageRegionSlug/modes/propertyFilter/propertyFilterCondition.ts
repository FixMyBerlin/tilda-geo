import { z } from 'zod'

/**
 * A filter condition on one property of a feature, as stored in the URL. Shared by the review list
 * filters (`review` param, `by`) and meant for the map filter (`filter` param), which uses the same
 * shape and rules:
 *
 * - one value or several (`string | string[]`): the property is one of them (OR)
 * - `{ min?, max? }`: the property is a number in the range, ends included
 * - `{ q }`: the property contains the text, ignoring case
 *
 * All conditions of a filter must match (AND). A missing property is the empty value `''`.
 */
export const zodPropertyFilterCondition = z.union([
  z.string(),
  z.array(z.string()),
  z.strictObject({ min: z.number().optional(), max: z.number().optional() }),
  z.strictObject({ q: z.string() }),
])

export type PropertyFilterCondition = z.infer<typeof zodPropertyFilterCondition>

/** Conditions by property key. */
export type PropertyFilterConditions = Record<string, PropertyFilterCondition>

export type PropertyFilterRange = { min?: number; max?: number }

/** Plain numbers only, also as a string like `"507.6"`; `"1,5"` or `"2 m"` are text. */
const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/

export const isPropertyFilterNumber = (text: string) => NUMBER_PATTERN.test(text)

/** A property as the text that is compared: trimmed, a missing property is `''`. */
export const propertyFilterText = (value: unknown) =>
  value === null || value === undefined ? '' : String(value).trim()

/** The checked values of a condition (none for a range or a text condition). */
export const conditionValues = (condition: PropertyFilterCondition | undefined) =>
  typeof condition === 'string' ? [condition] : Array.isArray(condition) ? condition : []

export const conditionRange = (condition: PropertyFilterCondition | undefined) =>
  condition !== undefined &&
  typeof condition === 'object' &&
  !Array.isArray(condition) &&
  !('q' in condition)
    ? condition
    : ({} satisfies PropertyFilterRange)

/** Checked values as a condition: one value as a plain string, none as `undefined`. */
export const valuesCondition = (values: string[]) => (values.length > 1 ? values : values[0])

export const rangeCondition = (range: PropertyFilterRange) =>
  range.min === undefined && range.max === undefined ? undefined : range

export const toggleValue = (values: string[], value: string) =>
  values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value]

const isEmptyCondition = (condition: PropertyFilterCondition) => {
  if (typeof condition === 'string') return false
  if (Array.isArray(condition)) return condition.length === 0
  if ('q' in condition) return condition.q.trim() === ''
  return condition.min === undefined && condition.max === undefined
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
const matchesPropertyFilterCondition = (text: string, condition: PropertyFilterCondition) => {
  if (typeof condition === 'string' || Array.isArray(condition)) {
    const values = conditionValues(condition)
    return values.length === 0 || values.includes(text)
  }
  if ('q' in condition) return text.toLowerCase().includes(condition.q.trim().toLowerCase())
  if (!isPropertyFilterNumber(text)) return false
  const number = Number(text)
  return (
    (condition.min === undefined || number >= condition.min) &&
    (condition.max === undefined || number <= condition.max)
  )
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
  if (typeof condition === 'string' || Array.isArray(condition)) {
    const values = conditionValues(condition)
    return values.length === 0 ? 'Alle' : values.map(valueLabel).join(', ')
  }
  if ('q' in condition) return `enthält „${condition.q.trim()}“`
  if (condition.min !== undefined && condition.max !== undefined) {
    return `${formatNumber(condition.min)} – ${formatNumber(condition.max)}`
  }
  if (condition.min !== undefined) return `ab ${formatNumber(condition.min)}`
  if (condition.max !== undefined) return `bis ${formatNumber(condition.max)}`
  return 'Alle'
}
