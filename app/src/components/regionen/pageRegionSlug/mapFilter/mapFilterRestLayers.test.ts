import {
  createPropertyExpression,
  featureFilter,
  latest,
  type StylePropertySpecification,
  validateStyleMin,
} from '@maplibre/maplibre-gl-style-spec'
import type { ExpressionSpecification } from 'maplibre-gl'
import { describe, expect, test } from 'vitest'
import { categories } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/categories.const'
import { mapFilterTables } from './mapFilterDatasets.const'
import { mapFilterRestLayers, restSize, type StyledLayer } from './mapFilterRestLayers'

const rest: ExpressionSpecification = ['!', ['==', ['get', 'surface'], 'asphalt']]
const restOf = (layers: StyledLayer[], minzoom = 0) =>
  mapFilterRestLayers({
    source: 'source',
    sourceLayer: 'table',
    layers,
    rest,
    minzoom,
    interactive: false,
  }).map(
    ({ layerProps }) => layerProps as Record<string, unknown> & { paint: Record<string, unknown> },
  )

const radiusAt = (value: unknown, zoom: number) => {
  const spec = latest.paint_circle['circle-radius'] as StylePropertySpecification
  const expression = createPropertyExpression(value, 'circle-radius', spec)
  if (expression.result === 'error') throw new Error(JSON.stringify(value))
  return expression.value.evaluate({ zoom })
}

describe('restSize', () => {
  test('a point is smaller than the matches at every zoom (the tree dataset)', () => {
    const styled = ['interpolate', ['linear'], ['zoom'], 8, 0, 13, 0.75, 22, 7.5]
    for (const zoom of [9, 11, 13, 16, 19, 22]) {
      const restRadius = radiusAt(restSize('circle-radius', styled), zoom)
      expect(restRadius).toBeGreaterThan(0)
      expect(restRadius).toBeLessThan(radiusAt(styled, zoom))
    }
  })

  test('a fixed size, a size by zoom step, a size by tag and the default of the style', () => {
    expect(restSize('line-width', 2)).toBe(1.2)
    expect(restSize('line-width', 10)).toBe(1.75)
    expect(restSize('line-width', ['step', ['zoom'], 1, 14, 10])).toEqual([
      'step',
      ['zoom'],
      0.6,
      14,
      1.75,
    ])
    expect(restSize('line-width', ['get', 'w'])).toEqual(['min', ['*', ['get', 'w'], 0.6], 1.75])
    expect(restSize('line-width', undefined)).toBe(0.6)
  })
})

describe('mapFilterRestLayers', () => {
  test('layers that only differ in color share one grey layer, with the filters of both', () => {
    const [layer, ...others] = restOf([
      { type: 'line', paint: { 'line-color': 'red' }, filter: ['==', ['get', 'a'], '1'] },
      { type: 'line', paint: { 'line-color': 'blue' }, filter: ['==', ['get', 'a'], '2'] },
    ])
    expect(others).toEqual([])
    const { filter } = featureFilter(layer?.filter as ExpressionSpecification, 'filter')
    const isDrawn = (properties: Record<string, unknown>) =>
      filter({ zoom: 14 }, { type: 2, properties } as never)
    expect(isDrawn({ a: '1' })).toBe(true)
    expect(isDrawn({ a: '1', surface: 'asphalt' })).toBe(false)
    // The style does not show it, so it is not grey either.
    expect(isDrawn({ a: '3' })).toBe(false)
  })

  test('the zoom range of the style, from the zoom the filter applies', () => {
    expect(restOf([{ type: 'line', minzoom: 14, maxzoom: 16 }], 11)).toMatchObject([
      { minzoom: 14, maxzoom: 16 },
    ])
    expect(restOf([{ type: 'line', minzoom: 5 }], 11)).toMatchObject([{ minzoom: 11 }])
    expect(restOf([{ type: 'line', maxzoom: 10 }], 11)).toEqual([])
  })

  test('nothing for an invisible layer, a heatmap or a text along a line', () => {
    expect(
      restOf([
        { type: 'line', paint: { 'line-opacity': 0 } },
        { type: 'heatmap' },
        { type: 'symbol', layout: { 'symbol-placement': 'line' } },
      ]),
    ).toEqual([])
  })

  test('an icon keeps a dot, unless the points are drawn already', () => {
    expect(restOf([{ type: 'symbol' }])).toMatchObject([{ type: 'circle' }])
    expect(
      restOf([{ type: 'symbol' }, { type: 'circle', paint: { 'circle-radius': 1 } }]),
    ).toHaveLength(1)
  })

  test('an icon keeps a dot in the zooms without the points', () => {
    const zooms = (layers: StyledLayer[]) =>
      restOf(layers).map(({ minzoom, maxzoom }) => [minzoom, maxzoom])
    expect(
      zooms([
        { type: 'circle', maxzoom: 14 },
        { type: 'symbol', minzoom: 14 },
      ]),
    ).toEqual([
      [0, 14],
      [14, 24],
    ])
    expect(zooms([{ type: 'circle', minzoom: 10, maxzoom: 14 }, { type: 'symbol' }])).toEqual([
      [10, 14],
      [0, 10],
      [14, 24],
    ])
  })
})

describe('what can be clicked', () => {
  const interactiveOf = (layers: StyledLayer[], interactive = true) =>
    mapFilterRestLayers({
      source: 'source',
      sourceLayer: 'table',
      layers,
      rest,
      minzoom: 0,
      interactive,
    })
      .filter((layer) => layer.interactive)
      .map(({ layerProps }) => layerProps)

  test('a line and a point as large as in the style, an area as a whole', () => {
    expect(interactiveOf([{ type: 'line', paint: { 'line-width': 6 } }])).toMatchObject([
      { id: 'mapfilter--source--table--line-highlight-0', paint: { 'line-width': 6 } },
    ])
    expect(interactiveOf([{ type: 'circle', paint: { 'circle-radius': 4 } }])).toMatchObject([
      { id: 'mapfilter--source--table--circle-highlight-0', paint: { 'circle-radius': 4 } },
    ])
    expect(interactiveOf([{ type: 'fill' }])).toMatchObject([
      { id: 'mapfilter--source--table--fill-0' },
    ])
  })

  test('the invisible layers that make a line easier to click', () => {
    expect(
      interactiveOf([{ type: 'line', paint: { 'line-opacity': 0, 'line-width': 12 } }]),
    ).toMatchObject([{ paint: { 'line-width': 12 } }])
  })

  test('nothing the style or the source excludes from the inspector', () => {
    expect(interactiveOf([{ type: 'line', interactive: false }])).toEqual([])
    expect(interactiveOf([{ type: 'line' }, { type: 'fill' }], false)).toEqual([])
  })
})

describe('the styles of the categories', () => {
  const styles = categories.flatMap((category) =>
    category.subcategories.flatMap((subcategory) =>
      subcategory.styles.flatMap((style) =>
        [...new Set((style.layers ?? []).map((layer) => layer['source-layer']))]
          .filter((table) => mapFilterTables.some((entry) => entry.table === table))
          .map((table) => ({
            name: `${subcategory.id}/${style.id}/${table}`,
            layers: (style.layers ?? []).filter((layer) => layer['source-layer'] === table),
          })),
      ),
    ),
  )

  test('MapLibre accepts every grey layer', () => {
    const errors = styles.flatMap(({ name, layers }) => {
      const restLayers = restOf(layers as StyledLayer[])
      return validateStyleMin({
        version: 8,
        sources: { source: { type: 'vector', tiles: [''] } },
        layers: restLayers as never,
      }).map((error) => `${name}: ${error.message}`)
    })
    expect(errors).toEqual([])
  })

  test('points are grey at every zoom the style shows them', () => {
    const missing = styles.flatMap(({ name, layers }) => {
      const restLayers = restOf(layers as StyledLayer[])
      const covers = (zoom: number) => (layer: Record<string, unknown>) =>
        Number(layer.minzoom ?? 0) <= zoom && zoom < Number(layer.maxzoom ?? 24)
      const points = (layers as StyledLayer[]).filter(
        ({ type, layout }) =>
          type === 'circle' || (type === 'symbol' && layout?.['symbol-placement'] === undefined),
      )
      return [8, 10, 12, 13.5, 14, 16, 19]
        .filter((zoom) => points.some(covers(zoom)))
        .filter(
          (zoom) => !restLayers.some((layer) => layer.type === 'circle' && covers(zoom)(layer)),
        )
        .map((zoom) => `${name} at ${zoom}`)
    })
    expect(missing).toEqual([])
  })
})
