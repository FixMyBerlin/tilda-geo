import type {
  StaticDatasetMapFilter,
  StaticDatasetMapFilterInput,
  StaticDatasetMapFilterKey,
  StaticDatasetMapFilterKind,
} from '../types'

/** Up to this many distinct values a property is offered as checkboxes, above as a text. */
const MAX_ENUM_VALUES = 30

/** The slider of a property of whole numbers has a step of 1 up to this span. */
const MAX_INTEGER_STEPS = 500

type Feature = { properties?: Record<string, unknown> | null }

const numericPattern = /^-?\d+(\.\d+)?$/

/** The text of a value as the map compares it (`to-string`); `undefined` for no value. */
const valueText = (value: unknown) => {
  if (typeof value === 'string') return value.trim() === '' ? undefined : value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return undefined
}

const asNumber = (value: unknown) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string' && numericPattern.test(value.trim())) return Number(value)
  return undefined
}

/** Drops the floating point noise of a product like `0.1 * 3`. */
const clean = (value: number) => Number(value.toPrecision(12))

/** 1, 2, 5 times a power of ten, the first one that is not below `raw`. */
const niceStep = (raw: number) => {
  const base = 10 ** Math.floor(Math.log10(raw))
  const factor = raw / base
  const nice = factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10
  return clean(nice * base)
}

const deriveStep = (min: number, max: number, allIntegers: boolean) => {
  const span = max - min
  if (span === 0) return 1
  if (allIntegers) return span <= MAX_INTEGER_STEPS ? 1 : niceStep(span / 200)
  return niceStep(span / 100)
}

const deriveRange = (
  numbers: number[],
  override: { min?: number; max?: number; step?: number },
) => {
  const dataMin = Math.min(...numbers)
  const dataMax = Math.max(...numbers)
  const step = override.step ?? deriveStep(dataMin, dataMax, numbers.every(Number.isInteger))
  const min = override.min ?? clean(Math.floor(clean(dataMin / step)) * step)
  const derivedMax = clean(Math.ceil(clean(dataMax / step)) * step)
  const max = override.max ?? (derivedMax > min ? derivedMax : clean(min + step))
  return { min, max, step }
}

const deriveKey = (features: Feature[], input: StaticDatasetMapFilterInput['keys'][number]) => {
  const {
    key,
    kind: kindOverride,
    ...rangeOverride
  } = typeof input === 'string' ? { key: input } : input

  const texts = new Set<string>()
  const numbers: number[] = []
  let allNumeric = true
  for (const feature of features) {
    const text = valueText(feature.properties?.[key])
    if (text === undefined) continue
    texts.add(text)
    const number = asNumber(feature.properties?.[key])
    if (number === undefined) allNumeric = false
    else numbers.push(number)
  }
  if (texts.size === 0) {
    throw new Error(`mapFilter: no feature of the data file has a value for "${key}"`)
  }

  const kind: StaticDatasetMapFilterKind =
    kindOverride ?? (allNumeric ? 'number' : texts.size <= MAX_ENUM_VALUES ? 'enum' : 'text')

  switch (kind) {
    case 'enum':
      return {
        key,
        kind,
        values: [...texts].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })),
      } satisfies StaticDatasetMapFilterKey
    case 'text':
      return { key, kind } satisfies StaticDatasetMapFilterKey
    case 'number':
      if (numbers.length === 0) {
        throw new Error(`mapFilter: "${key}" is a number but no value of it is a number`)
      }
      return {
        key,
        kind,
        range: deriveRange(numbers, rangeOverride),
      } satisfies StaticDatasetMapFilterKey
  }
}

/**
 * Resolves the `mapFilter` of a dataset against the data file: for every listed property the
 * distinct values (`enum`) or the range (`number`), so the app needs nothing but the stored
 * result. A property no feature has throws: it is a typo in `meta.ts`.
 */
export const deriveMapFilter = (
  features: Feature[],
  input: StaticDatasetMapFilterInput,
): StaticDatasetMapFilter => {
  const duplicate = input.keys
    .map((entry) => (typeof entry === 'string' ? entry : entry.key))
    .find((key, index, keys) => keys.indexOf(key) !== index)
  if (duplicate) throw new Error(`mapFilter: "${duplicate}" is listed twice`)
  return { keys: input.keys.map((entry) => deriveKey(features, entry)) }
}
