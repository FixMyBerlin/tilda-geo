import type { ExpressionSpecification } from 'maplibre-gl'
import { describe, expect, test } from 'vitest'
import { buildUploadLayerProps, type RenderableUploadLayer } from './buildUploadLayerProps'

const fillLayer = {
  id: 'test-fill',
  type: 'fill',
  paint: { 'fill-color': '#000' },
} satisfies RenderableUploadLayer

const baseParams = {
  layerId: 'layer-1',
  sourceId: 'source-1',
  debugLayerStyles: false,
}

describe('buildUploadLayerProps()', () => {
  test('forwards minzoom and maxzoom when they are numbers', () => {
    const result = buildUploadLayerProps({
      ...baseParams,
      layer: { ...fillLayer, minzoom: 10, maxzoom: 12 },
    })
    expect(result.minzoom).toBe(10)
    expect(result.maxzoom).toBe(12)
  })

  test('forwards minzoom 0', () => {
    const result = buildUploadLayerProps({
      ...baseParams,
      layer: { ...fillLayer, minzoom: 0 },
    })
    expect(result.minzoom).toBe(0)
    expect(result.maxzoom).toBeUndefined()
  })

  test('omits minzoom and maxzoom when they are not numbers', () => {
    const result = buildUploadLayerProps({
      ...baseParams,
      layer: fillLayer,
    })
    expect(result.minzoom).toBeUndefined()
    expect(result.maxzoom).toBeUndefined()
  })

  test('keeps the filter of the layer and adds the filter of the map filter', () => {
    const featureFilter = ['==', ['get', 'a'], 'x'] satisfies ExpressionSpecification
    const layer = {
      ...fillLayer,
      filter: ['==', ['get', 'b'], 'y'],
    } satisfies RenderableUploadLayer
    expect(buildUploadLayerProps({ ...baseParams, layer, featureFilter }).filter).toEqual([
      'all',
      ['all', ['==', ['get', 'b'], 'y']],
      featureFilter,
    ])
    expect(buildUploadLayerProps({ ...baseParams, layer }).filter).toEqual([
      'all',
      ['==', ['get', 'b'], 'y'],
    ])
  })
})
