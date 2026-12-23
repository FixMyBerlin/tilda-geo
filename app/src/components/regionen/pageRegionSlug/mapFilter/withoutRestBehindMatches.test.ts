import type { MapGeoJSONFeature } from 'react-map-gl/maplibre'
import { describe, expect, test } from 'vitest'
import { withoutRestBehindMatches } from './withoutRestBehindMatches'

const feature = (layerId: string, type: string, source = 'source') =>
  ({ layer: { id: layerId }, geometry: { type }, source }) as unknown as MapGeoJSONFeature

const restLine = feature('mapfilter--a--line-highlight-0', 'LineString')
const restArea = feature('mapfilter--a--fill-0', 'Polygon')

describe('withoutRestBehindMatches', () => {
  test('the rest alone is kept', () => {
    expect(withoutRestBehindMatches([restLine, restArea])).toEqual([restLine, restArea])
  })

  test('a match wins', () => {
    const match = feature('styled', 'LineString')
    expect(withoutRestBehindMatches([restLine, match, restArea])).toEqual([match])
  })

  test('an area only wins over grey areas', () => {
    const area = feature('styled', 'MultiPolygon')
    expect(withoutRestBehindMatches([restLine, area, restArea])).toEqual([restLine, area])
  })

  test('a note does not hide the rest', () => {
    const note = feature('notes', 'Point', 'osm-notes-source')
    expect(withoutRestBehindMatches([note, restLine])).toEqual([note, restLine])
  })
})
