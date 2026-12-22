import { z } from 'zod'
import {
  PROPERTY_FILTER_LIST_SEPARATOR,
  PROPERTY_FILTER_NUMBER_PATTERN,
  propertyFilterListItems,
  roundToStep,
  withoutFloatNoise,
} from '@/components/regionen/pageRegionSlug/modes/propertyFilter/propertyFilterCondition'
import {
  type StaticDatasetMapFilter,
  staticDatasetMapFilterKindSchema,
} from '@/server/uploads/mapDatasetUploadConfigs.schema'

/** Up to this many distinct values a property is offered as checkboxes, above as a text. */
const MAX_ENUM_VALUES = 30

/** The slider of a property of whole numbers has a step of 1 up to this span. */
const MAX_INTEGER_STEPS = 500

// Strict, so a range for an id list is an error instead of being dropped.
const keyInputSchema = z.union([
  z.strictObject({ key: z.string(), kind: z.literal('ids') }),
  z.strictObject({
    key: z.string(),
    /** Default: `number`, `enum` or `text`, derived from the values; `list` only when set */
    kind: staticDatasetMapFilterKindSchema.exclude(['ids']).optional(),
    /** `number` only: the ends and the step of the slider. Default: derived from the values */
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
  }),
])

type KeyInput = z.infer<typeof keyInputSchema>

const staticDatasetMapFilterInputSchema = z.object({
  keys: z
    .array(z.union([z.string().transform((key): KeyInput => ({ key })), keyInputSchema]))
    .superRefine((keys, ctx) => {
      const duplicate = keys.find(
        ({ key }, index) => keys.findIndex((entry) => entry.key === key) !== index,
      )
      if (duplicate) ctx.addIssue({ code: 'custom', message: `"${duplicate.key}" is listed twice` })
    }),
})

/**
 * The map filter of a dataset as written in `meta.ts`: the properties of the data file that can
 * be filtered, by name or with overrides of what the upload script derives from the data.
 */
export type StaticDatasetMapFilterInput = z.input<typeof staticDatasetMapFilterInputSchema>

const featureCollectionSchema = z.object({
  features: z.array(z.object({ properties: z.record(z.string(), z.unknown()).nullish() })),
})

/** The text of a value as the map compares it (`to-string`); blank strings are no value. */
const valueTextSchema = z
  .union([z.string().refine((value) => value.trim() !== ''), z.number(), z.boolean()])
  .transform(String)

const numberSchema = z.union([
  z.number(),
  z.string().trim().regex(PROPERTY_FILTER_NUMBER_PATTERN).transform(Number),
])

/** 1, 2, 5 times a power of ten, the first one that is not below `raw`. */
const niceStep = (raw: number) => {
  const base = 10 ** Math.floor(Math.log10(raw))
  const factor = raw / base
  const nice = factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10
  return withoutFloatNoise(nice * base)
}

const deriveStep = (min: number, max: number, allIntegers: boolean) => {
  const span = max - min
  if (span === 0) return 1
  if (allIntegers) return span <= MAX_INTEGER_STEPS ? 1 : niceStep(span / 200)
  return niceStep(span / 100)
}

type NumberStats = { min: number; max: number; allIntegers: boolean }

const deriveRange = (
  { min: dataMin, max: dataMax, allIntegers }: NumberStats,
  override: { min?: number; max?: number; step?: number },
) => {
  const step = override.step ?? deriveStep(dataMin, dataMax, allIntegers)
  const min = override.min ?? roundToStep(Math.floor, dataMin, step)
  const derivedMax = roundToStep(Math.ceil, dataMax, step)
  const max = override.max ?? (derivedMax > min ? derivedMax : withoutFloatNoise(min + step))
  return { min, max, step }
}

const compareText = (a: string, b: string) => a.localeCompare(b, 'de', { numeric: true })

const listItems = (key: string) => (text: string) => {
  const items = text.split(PROPERTY_FILTER_LIST_SEPARATOR)
  if (items.some((item) => item.trim() !== '' && !/^ ?\S(.*\S)? ?$/.test(item))) {
    throw new Error(
      `mapFilter: "${key}" has the value "${text}". The map finds an item of a list only with at most one space next to "${PROPERTY_FILTER_LIST_SEPARATOR}": write it like "a; b".`,
    )
  }
  return propertyFilterListItems(text)
}

type Feature = z.infer<typeof featureCollectionSchema>['features'][number]
type MapFilterKey = StaticDatasetMapFilter['keys'][number]

const deriveKey = (features: Feature[], input: KeyInput) => {
  const { key } = input
  const texts = new Set<string>()
  // Kept in the loop: `Math.min(...numbers)` overflows the stack above ~1M values.
  const stats: NumberStats = { min: Infinity, max: -Infinity, allIntegers: true }
  let allNumeric = true
  for (const feature of features) {
    const value = feature.properties?.[key]
    const text = valueTextSchema.safeParse(value).data
    if (text === undefined) continue
    texts.add(text)
    const number = numberSchema.safeParse(value).data
    if (number === undefined) allNumeric = false
    else {
      stats.min = Math.min(stats.min, number)
      stats.max = Math.max(stats.max, number)
      stats.allIntegers &&= Number.isInteger(number)
    }
  }
  if (texts.size === 0) {
    throw new Error(`mapFilter: no feature of the data file has a value for "${key}"`)
  }

  if (input.kind === 'ids') return input satisfies MapFilterKey

  const kind =
    input.kind ?? (allNumeric ? 'number' : texts.size <= MAX_ENUM_VALUES ? 'enum' : 'text')

  switch (kind) {
    case 'enum':
      return { key, kind, values: [...texts].sort(compareText) } satisfies MapFilterKey
    case 'list':
      return {
        key,
        kind,
        values: [...new Set([...texts].flatMap(listItems(key)))].sort(compareText),
      } satisfies MapFilterKey
    case 'text':
      return { key, kind } satisfies MapFilterKey
    case 'number':
      if (stats.min > stats.max) {
        throw new Error(`mapFilter: "${key}" is a number but no value of it is a number`)
      }
      return { key, kind, range: deriveRange(stats, input) } satisfies MapFilterKey
  }
}

/**
 * Resolves the `mapFilter` of a dataset against the data file: for every listed property the
 * distinct values (`enum`), the distinct items (`list`) or the range (`number`), so the app needs
 * nothing but the stored result. A property no feature has throws: it is a typo in `meta.ts`.
 */
export const deriveMapFilter = (
  featureCollection: unknown,
  input: StaticDatasetMapFilterInput,
): StaticDatasetMapFilter => {
  const { features } = featureCollectionSchema.parse(featureCollection)
  const { keys } = staticDatasetMapFilterInputSchema.parse(input)
  return { keys: keys.map((entry) => deriveKey(features, entry)) }
}
