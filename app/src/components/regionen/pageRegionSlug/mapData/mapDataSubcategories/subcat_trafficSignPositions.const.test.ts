import { createExpression, type Feature } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import { subcat_trafficSignPositions } from './subcat_trafficSignPositions.const'

const toFeature = (properties: Record<string, unknown>) =>
  ({
    properties,
    type: 1,
    id: 1,
    geometry: { type: 'Point', coordinates: [0, 0] },
  }) as unknown as Feature

const layerIn = (styleId: string, layerId: string) => {
  const layer = subcat_trafficSignPositions.styles
    .find((style) => style.id === styleId)
    ?.layers?.find((item) => item.id === layerId)
  if (!layer) throw new Error(`No layer ${layerId} in style ${styleId}`)
  return layer
}

const layerIds = (styleId: string) =>
  subcat_trafficSignPositions.styles
    .find((style) => style.id === styleId)
    ?.layers?.map((layer) => layer.id) ?? []

const featureMatches = (styleId: string, layerId: string, properties: Record<string, unknown>) => {
  const { filter } = layerIn(styleId, layerId)
  if (filter === undefined) return true
  const expression = createExpression(filter, 'filter')
  if (expression.result !== 'success') throw new Error(`The filter of ${layerId} is invalid`)
  return expression.value.evaluate({ zoom: 15 }, toFeature(properties)) === true
}

const paintValue = ({
  styleId,
  layerId,
  property,
  properties,
}: {
  styleId: string
  layerId: string
  property: 'fill-color' | 'fill-opacity'
  properties: Record<string, unknown>
}) => {
  const paint: Record<string, unknown> | undefined = layerIn(styleId, layerId).paint
  if (!paint || !(property in paint)) throw new Error(`No ${property} in ${layerId}`)
  const expression = createExpression(paint[property], property)
  if (expression.result !== 'success') throw new Error(`The ${property} expression is invalid`)
  return expression.value.evaluate({ zoom: 15 }, toFeature(properties))
}

describe('subcat_trafficSignPositions styles', () => {
  test('the default style draws the sign dots and cards on the sign layer', () => {
    expect(subcat_trafficSignPositions.styles.map((style) => style.id)).toEqual([
      'hidden',
      'default',
      'zones',
    ])
    expect(layerIds('default')).toEqual(['signs-dots', 'signs-cards'])
    for (const layer of subcat_trafficSignPositions.styles.find((style) => style.id === 'default')
      ?.layers ?? []) {
      expect(layer['source-layer']).toBe('trafficSigns')
    }
  })

  test('the zones style draws zones, gaps and candidates under the sign layers', () => {
    expect(layerIds('zones')).toEqual([
      'zones-fill',
      'zones-outline',
      'zones-outline-assumed',
      'zones-gaps-fill',
      'zones-gaps-outline',
      'zones-candidates-fill',
      'zones-candidates-outline',
      'signs-dots',
      'signs-cards',
    ])
    expect(layerIn('zones', 'zones-fill')['source-layer']).toBe('trafficSignZones')
    expect(layerIn('zones', 'zones-gaps-outline')['source-layer']).toBe('trafficSignZones')
    expect(layerIn('zones', 'signs-dots')['source-layer']).toBe('trafficSigns')
    expect(layerIn('zones', 'signs-cards')['source-layer']).toBe('trafficSigns')
  })

  test('zone layers take zones and gaps apart by `kind`', () => {
    const zone = { kind: 'zone', zone_class: 'speed', zone_value: '30' }
    const assumedZone = { ...zone, zone_source: 'maxspeed' }
    const gap = { kind: 'gap', zone_class: 'speed' }
    for (const layerId of ['zones-fill', 'zones-outline']) {
      expect(featureMatches('zones', layerId, zone)).toBe(true)
      expect(featureMatches('zones', layerId, gap)).toBe(false)
    }
    expect(featureMatches('zones', 'zones-outline-assumed', assumedZone)).toBe(true)
    expect(featureMatches('zones', 'zones-outline-assumed', gap)).toBe(false)
    for (const layerId of ['zones-gaps-fill', 'zones-gaps-outline']) {
      expect(featureMatches('zones', layerId, gap)).toBe(true)
      expect(featureMatches('zones', layerId, zone)).toBe(false)
    }
  })

  test('zone fills have one colour per zone class, and a fallback for other classes', () => {
    const fillColor = (zoneClass: string) =>
      paintValue({
        styleId: 'zones',
        layerId: 'zones-fill',
        property: 'fill-color',
        properties: { kind: 'zone', zone_class: zoneClass },
      })
    const colors = ['speed', 'bicycle', 'living', 'pedestrian', 'parking'].map(fillColor)
    expect(new Set(colors).size).toBe(5)
    expect(fillColor('something_new')).toBe(fillColor('parking'))
  })

  test('a zone assumed from a maxspeed is drawn with half the fill opacity, a tagged zone and a zone without zone_source with the full one', () => {
    const fillOpacity = (properties: Record<string, unknown>) =>
      paintValue({ styleId: 'zones', layerId: 'zones-fill', property: 'fill-opacity', properties })
    const speed = { kind: 'zone', zone_class: 'speed', zone_value: '30' }

    expect(fillOpacity({ ...speed, zone_source: 'maxspeed' })).toBe(0.11)
    expect(fillOpacity({ ...speed, zone_source: 'tag' })).toBe(0.22)
    expect(fillOpacity(speed)).toBe(0.22)
    expect(
      paintValue({
        styleId: 'zones',
        layerId: 'zones-fill',
        property: 'fill-color',
        properties: { ...speed, zone_source: 'maxspeed' },
      }),
    ).toBe(
      paintValue({
        styleId: 'zones',
        layerId: 'zones-fill',
        property: 'fill-color',
        properties: speed,
      }),
    )
  })

  test('the outline of an assumed zone is dashed and only it; the tagged outline is solid', () => {
    const speed = { kind: 'zone', zone_class: 'speed', zone_value: '30' }
    const assumed = { ...speed, zone_source: 'maxspeed' }
    const tagged = { ...speed, zone_source: 'tag' }

    expect(layerIn('zones', 'zones-outline').paint).not.toHaveProperty('line-dasharray')
    expect(layerIn('zones', 'zones-outline-assumed').paint).toHaveProperty('line-dasharray')

    expect(featureMatches('zones', 'zones-outline', assumed)).toBe(false)
    expect(featureMatches('zones', 'zones-outline-assumed', assumed)).toBe(true)
    expect(featureMatches('zones', 'zones-outline', tagged)).toBe(true)
    expect(featureMatches('zones', 'zones-outline-assumed', tagged)).toBe(false)
    expect(featureMatches('zones', 'zones-outline', speed)).toBe(true)
    expect(featureMatches('zones', 'zones-outline-assumed', speed)).toBe(false)
  })
})
