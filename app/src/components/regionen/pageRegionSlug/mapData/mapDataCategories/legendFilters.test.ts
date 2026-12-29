import { Color, createExpression, featureFilter } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import { mapFilterConditions, mapFilterKeyIndex } from '../../mapFilter/mapFilterConditions'
import { mapFilterTablesForCategories } from '../../mapFilter/mapFilterDatasets.const'
import { mapFilterKeysOfTable } from '../../mapFilter/mapFilterKeys'
import {
  matchesPropertyFilterCondition,
  type PropertyFilterRange,
} from '../../modes/propertyFilter/propertyFilterCondition'
import { categories } from './categories.const'

const tables = mapFilterTablesForCategories(categories.map((category) => category.id))

const styles = categories.flatMap((category) =>
  category.subcategories.flatMap((subcategory) =>
    subcategory.styles.flatMap((style) => {
      const legends = (style.legends ?? []).filter((legend) => legend.filter)
      if (!legends.length) return []
      return [
        {
          name: `${category.id}/${subcategory.id}/${style.id}`,
          layers: style.layers ?? [],
          legends,
        },
      ]
    }),
  ),
)

type Properties = Record<string, string | number>

const colorSpec = {
  type: 'color',
  'property-type': 'data-driven',
  expression: { interpolated: false, parameters: ['zoom', 'feature'] },
} as const

const colorOf = (color: unknown, properties: Properties) => {
  if (typeof color === 'string') return String(Color.parse(color))
  const parsed = createExpression(color, 'layers[0].paint', colorSpec as never)
  if (parsed.result !== 'success') return undefined
  const value = parsed.value.evaluate({ zoom: 18 }, { type: 2, properties } as never)
  return String(Color.parse(value as string) ?? value)
}

type Layers = (typeof styles)[number]['layers']

/** Hit areas are invisible. */
const visibleLayers = (layers: Layers) =>
  layers.filter(
    ({ paint = {} }) =>
      !Object.entries(paint).some(([name, value]) => name.endsWith('-opacity') && value === 0),
  )

/** The layers that show a feature with only this property. */
const drawnLayers = (layers: Layers, properties: Properties) =>
  visibleLayers(layers).filter((layer) =>
    featureFilter(layer.filter as never, 'layers[0].filter').filter({ zoom: 18 }, {
      type: 2,
      properties,
    } as never),
  )

/** The layers whose filter also needs another property, e.g. public parking. */
const layersOnOtherProperties = (layers: Layers, key: string) =>
  visibleLayers(layers).filter(({ filter }) =>
    [...JSON.stringify(filter ?? []).matchAll(/\["(?:get|has)","([^"]+)"/g)].some(
      ([, property]) => property !== key,
    ),
  )

const colorsOf = (layers: Layers, properties: Properties) =>
  layers.flatMap(({ type, paint = {} }) => {
    const colors = Object.entries(paint).filter(([name]) => name.endsWith('-color'))
    // A line without a color is black.
    if (type === 'line' && colors.length === 0) return [String(Color.black)]
    return colors.map(([, value]) => colorOf(value, properties))
  })

/** The color closest to `color`, as a number is drawn in a mix of two of them. */
const closestColor = (color: string, colors: string[]) => {
  const distance = (other: string) => {
    const [a, b] = [Color.parse(color)!, Color.parse(other)!]
    return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b)
  }
  return [...colors].sort((a, b) => distance(a) - distance(b))[0]
}

/** The numbers of the slider, the ends of the entries, one above each upper end and walking speed. */
const sampleNumbers = (
  range: { min: number; max: number; step: number },
  entries: PropertyFilterRange[],
) => [
  ...Array.from(
    { length: Math.round((range.max - range.min) / range.step) + 1 },
    (_, index) => range.min + index * range.step,
  ),
  ...entries
    .flatMap(({ min, max }) => [min, max, max === undefined ? undefined : max + 1])
    .filter((end) => end !== undefined),
  7,
]

describe('legend filters', () => {
  test.each(styles)('$name: one map filter key, valid for its table', ({ layers, legends }) => {
    const filters = legends.map((legend) => legend.filter!)
    expect(new Set(filters.map(({ table, key }) => [table, key].join())).size).toBe(1)
    const { table, key } = filters[0]!
    expect(layers.map((layer) => layer['source-layer'])).toContain(table)
    const tableConfig = tables.find((candidate) => candidate.table === table)
    expect(tableConfig, `${table} is a map filter table`).toBeDefined()
    const keyIndex = mapFilterKeyIndex(mapFilterKeysOfTable(tableConfig!))
    for (const { condition } of filters) {
      // The map filter drops an unknown key and values the topic doc does not list.
      const [checked] = mapFilterConditions(keyIndex, { [key]: condition })
      expect(checked, `${key}: ${JSON.stringify(condition)}`).toBeDefined()
      if (checked?.kind === 'values') expect(checked.values).toEqual(condition)
    }
  })

  // A feature with a value of an entry is drawn in the color of the entry.
  test.each(styles)('$name: the values of an entry have its color', ({ layers, legends }) => {
    for (const { filter, style } of legends) {
      if (!Array.isArray(filter!.condition)) continue
      for (const value of filter!.condition) {
        const properties = value === '' ? {} : { [filter!.key]: value }
        const drawn = drawnLayers(layers, properties)
        const colors = colorsOf(
          drawn.length > 0 ? drawn : layersOnOtherProperties(layers, filter!.key),
          properties,
        )
        expect(colors, `${filter!.key}=${value}`).toContain(String(Color.parse(style.color)))
      }
    }
  })

  // The other way round: an entry misses no value the map draws in its color.
  test.each(styles)(
    '$name: every value in the color of an entry is in it',
    ({ layers, legends }) => {
      const { table, key } = legends[0]!.filter!
      const filterKey = mapFilterKeysOfTable(tables.find((entry) => entry.table === table)!).find(
        (entry) => entry.key === key,
      )!
      const missing = filterKey.values.flatMap(({ value }) => {
        const properties = { [key]: value }
        const colors = colorsOf(drawnLayers(layers, properties), properties)
        const inColor = legends.filter(({ style }) =>
          colors.includes(String(Color.parse(style.color))),
        )
        const listed = inColor.some(
          ({ filter }) => Array.isArray(filter!.condition) && filter!.condition.includes(value),
        )
        return inColor.length > 0 && !listed
          ? [`${value} (${inColor.map(({ name }) => name)})`]
          : []
      })
      expect(missing).toEqual([])
    },
  )

  test.each(styles.filter(({ legends }) => !Array.isArray(legends[0]!.filter!.condition)))(
    '$name: every number the map draws is in an entry, which starts close to its color',
    ({ layers, legends }) => {
      const { table, key } = legends[0]!.filter!
      const { range } = mapFilterKeysOfTable(tables.find((entry) => entry.table === table)!).find(
        (entry) => entry.key === key,
      )!
      const entries = legends.map(({ filter, style }) => ({
        range: filter!.condition as PropertyFilterRange,
        color: String(Color.parse(style.color)),
      }))
      for (const { range: entry, color } of entries) {
        const properties = { [key]: entry.min ?? range!.min }
        const colors = colorsOf(drawnLayers(layers, properties), properties).map((drawn) =>
          closestColor(
            drawn!,
            entries.map((other) => other.color),
          ),
        )
        expect(colors, JSON.stringify(entry)).toContain(color)
      }
      const ranges = entries.map((entry) => entry.range)
      for (const number of sampleNumbers(range!, ranges)) {
        if (drawnLayers(layers, { [key]: number }).length === 0) continue
        const matching = ranges.filter((entry) =>
          matchesPropertyFilterCondition(String(number), entry),
        )
        expect(matching.length, `${key}=${number}`).toBeGreaterThan(0)
      }
    },
  )
})
