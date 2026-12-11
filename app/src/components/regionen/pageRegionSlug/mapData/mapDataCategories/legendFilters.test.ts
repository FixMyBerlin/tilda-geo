import { Color, createExpression } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import { mapFilterConditions, mapFilterKeyIndex } from '../../mapFilter/mapFilterConditions'
import { mapFilterTablesForCategories } from '../../mapFilter/mapFilterDatasets.const'
import { mapFilterKeysOfTable } from '../../mapFilter/mapFilterKeys'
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

const colorSpec = {
  type: 'color',
  'property-type': 'data-driven',
  expression: { interpolated: false, parameters: ['zoom', 'feature'] },
} as const

const colorOf = (expression: unknown, properties: Record<string, string>) => {
  const parsed = createExpression(expression, colorSpec as never)
  if (parsed.result !== 'success') return undefined
  const color = parsed.value.evaluate({ zoom: 18 }, { type: 2, properties } as never)
  return String(Color.parse(color as string) ?? color)
}

describe('legend filters', () => {
  test.each(styles)('$name: one map filter key, valid for its table', ({ legends }) => {
    const filters = legends.map((legend) => legend.filter!)
    expect(new Set(filters.map(({ table, key }) => `${table}.${key}`)).size).toBe(1)
    const { table, key } = filters[0]!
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

  // Where a layer picks its color by the value, every value of an entry gets the entry's color.
  test.each(styles)(
    '$name: the map draws the values of an entry in its color',
    ({ layers, legends }) => {
      const colorExpressions = layers.flatMap((layer) =>
        Object.entries(layer.paint ?? {}).flatMap(([property, value]) =>
          property.endsWith('-color') && Array.isArray(value) ? [value] : [],
        ),
      )
      for (const { filter, style } of legends) {
        if (!Array.isArray(filter!.condition)) continue
        const expected = String(Color.parse(style.color))
        for (const value of filter!.condition) {
          const properties = value === '' ? {} : { [filter!.key]: value }
          const colors = colorExpressions.map((expression) => colorOf(expression, properties))
          if (colors.every((color) => color === colors[0])) continue // no color by value here
          expect(colors, `${filter!.key}=${value}`).toContain(expected)
        }
      }
    },
  )
})
