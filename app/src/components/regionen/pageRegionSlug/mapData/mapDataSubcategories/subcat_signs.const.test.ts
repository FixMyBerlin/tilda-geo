import { createExpression, type Feature } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import { parseTrafficSignCardImageId } from '../trafficSigns/trafficSignCardImageId'
import { subcat_signs } from './subcat_signs.const'

const signCardLayout = subcat_signs.styles
  .find((style) => style.id === 'default')
  ?.layers?.find((layer) => layer.id === 'signs-cards')?.layout

const toFeature = (properties: Record<string, unknown>) =>
  ({
    properties,
    type: 1,
    id: 1,
    geometry: { type: 'Point', coordinates: [0, 0] },
  }) as unknown as Feature

const iconImageFor = (properties: Record<string, unknown>) => {
  if (!signCardLayout || !('icon-image' in signCardLayout)) throw new Error('No card layer')
  const expression = createExpression(signCardLayout['icon-image'], 'icon-image')
  if (expression.result !== 'success') throw new Error('The icon-image expression is invalid')
  return expression.value.evaluate({ zoom: 15 }, toFeature(properties))
}

const layerIds = (styleId: string) =>
  subcat_signs.styles.find((style) => style.id === styleId)?.layers?.map((layer) => layer.id) ?? []

describe('subcat_signs card image id', () => {
  test('a feature uses its columns JSON as card image id', () => {
    const id = iconImageFor({
      columns: '[{"d":135,"s":"DE:240,1022-10"},{"d":315,"s":"DE:239"}]',
    })
    expect(parseTrafficSignCardImageId(id)).toEqual([
      { d: 135, s: 'DE:240,1022-10' },
      { d: 315, s: 'DE:239' },
    ])
  })
})

describe('subcat_signs (parking category)', () => {
  test('keeps the style ids of the parking category and draws the sign cards and dots', () => {
    expect(subcat_signs.styles.map((style) => style.id)).toEqual(['hidden', 'default'])
    expect(layerIds('default')).toEqual(['signs-dots', 'signs-cards'])
    for (const layer of subcat_signs.styles.find((style) => style.id === 'default')?.layers ?? []) {
      expect(layer['source-layer']).toBe('trafficSigns')
    }
  })
})
