import type { MapGeoJSONFeature } from 'react-map-gl/maplibre'
import { describe, expect, test } from 'vitest'
import type { UrlFeature } from '../types'
import { featureIdsEqual } from './featureIdsEqual'
import { adlerChecksum, parseFeaturesParam, serializeFeaturesParam } from './featuresParamCodec'
import {
  dataKeyOf,
  findMapFeature,
  foundOrDrawn,
  urlFeatureMatchesSource,
} from './useSelectedFeatures'

describe('featureIdsEqual', () => {
  test('matches string and number forms of the same id', () => {
    expect(featureIdsEqual('10205', 10205)).toBe(true)
    expect(featureIdsEqual(10205, '10205')).toBe(true)
    expect(featureIdsEqual(10205, 10205)).toBe(true)
    expect(featureIdsEqual('10205', '10205')).toBe(true)
  })

  test('rejects different ids and nullish values', () => {
    expect(featureIdsEqual('10205', 10206)).toBe(false)
    expect(featureIdsEqual(null, 10205)).toBe(false)
    expect(featureIdsEqual('10205', undefined)).toBe(false)
  })
})

const tildaBikelanes = 'cat:bikelanes--source:atlas_bikelanes--subcat:bikelanes'
const tildaRoads = 'cat:roads--source:atlas_roads--subcat:roads'
const slugB = 'infravelo-datensatz-b'
const slugC = 'infravelo-datensatz-c'
const staticB = `${slugB}--wege`
const staticC = slugC

const rendered = (source: string, id: string | number, layerId = `${source}--layer`) =>
  ({ id, source, layer: { id: layerId } }) as unknown as MapGeoJSONFeature

const urlFeature = (sourceId: string | number, id: string | number) =>
  ({ id, sourceId, coordinates: [13.4, 52.5] }) as UrlFeature

describe('urlFeatureMatchesSource', () => {
  test('TILDA registry id matches every category key of that source', () => {
    expect(urlFeatureMatchesSource(tildaBikelanes, 'atlas_bikelanes')).toBe(true)
    expect(urlFeatureMatchesSource(tildaRoads, 'atlas_bikelanes')).toBe(false)
  })

  test('additional sources match their plain source id', () => {
    expect(urlFeatureMatchesSource('qa-source', 'qa-source')).toBe(true)
    expect(urlFeatureMatchesSource('qa-source', 'internal-notes-source')).toBe(false)
  })

  test('static checksum matches the upload slug of the source key', () => {
    expect(urlFeatureMatchesSource(staticB, adlerChecksum(slugB))).toBe(true)
    expect(urlFeatureMatchesSource(staticC, adlerChecksum(slugC))).toBe(true)
    expect(urlFeatureMatchesSource(staticC, adlerChecksum(slugB))).toBe(false)
    expect(urlFeatureMatchesSource(tildaBikelanes, adlerChecksum(tildaBikelanes))).toBe(false)
  })
})

describe('findMapFeature', () => {
  test('picks the feature of the URL source when two static datasets share an id', () => {
    const b = rendered(staticB, '0003_0124.01-0')
    const c = rendered(staticC, '0003_0124.01-0')
    const [parsed] = parseFeaturesParam(
      serializeFeaturesParam([urlFeature(slugC, '0003_0124.01-0')]),
    )
    expect(findMapFeature(parsed!, [b, c])).toBe(c)
    expect(findMapFeature(parsed!, [c, b])).toBe(c)
  })

  test('picks the feature of the URL source when two TILDA sources share an id', () => {
    const bikelane = rendered(tildaBikelanes, 'way/123')
    const road = rendered(tildaRoads, 'way/123')
    const [parsed] = parseFeaturesParam(
      serializeFeaturesParam([urlFeature('atlas_roads', 'way/123')]),
    )
    expect(findMapFeature(parsed!, [bikelane, road])).toBe(road)
  })

  test('skips highlight layers', () => {
    const highlight = rendered(tildaRoads, 'way/123', 'roads--layer--highlight')
    const road = rendered(tildaRoads, 'way/123')
    expect(findMapFeature(urlFeature('atlas_roads', 'way/123'), [highlight, road])).toBe(road)
  })

  test('without a source match, falls back to the id when only one data source has it', () => {
    const b = rendered(staticB, 7)
    const bOtherLayer = rendered(staticB, 7, 'other-layer')
    expect(findMapFeature(urlFeature(12345, 7), [b, bOtherLayer])).toBe(b)
  })

  test('without a source match, selects nothing when several data sources have the id', () => {
    const b = rendered(staticB, 7)
    const c = rendered(staticC, 7)
    expect(findMapFeature(urlFeature(12345, 7), [b, c])).toBeUndefined()
  })
})

describe('foundOrDrawn', () => {
  const road = rendered(tildaRoads, 'way/123')
  const url = urlFeature('atlas_roads', 'way/123')
  const shownData = new Set([dataKeyOf(tildaRoads, undefined), dataKeyOf(tildaRoads, 'bikelanes')])
  const find = (
    map: object,
    zoom: number,
    renderedFeatures: MapGeoJSONFeature[],
    shown = shownData,
  ) => foundOrDrawn({ map, zoom, urlFeature: url, renderedFeatures, shownData: shown })

  test('a feature that is not drawn anymore is still found, and wins over one of another source', () => {
    const map = {}
    expect(find(map, 14, [road])).toBe(road)
    expect(find(map, 14, [])).toBe(road)
    expect(find(map, 14, [rendered(tildaBikelanes, 'way/123')])).toBe(road)
    expect(find({}, 14, [])).toBeUndefined()
  })

  test('a feature whose data is switched off is not found, until it is switched on again', () => {
    const map = {}
    expect(find(map, 14, [road])).toBe(road)
    expect(find(map, 14, [], new Set([dataKeyOf(tildaBikelanes, undefined)]))).toBeUndefined()
    expect(find(map, 14, [])).toBe(road)
  })

  test('a feature from far out, without all its tags, does not replace the one found', () => {
    const map = {}
    const full = { ...road, sourceLayer: 'bikelanes' } as MapGeoJSONFeature
    const reduced = { ...road, sourceLayer: 'bikelanes' } as MapGeoJSONFeature
    expect(find(map, 5, [reduced])).toBe(reduced)
    expect(find(map, 14, [full])).toBe(full)
    expect(find(map, 5, [reduced])).toBe(full)
  })
})

describe('features param codec', () => {
  test('a static checksum survives parse and serialize unchanged', () => {
    const wire = `${adlerChecksum(slugB)}|0003_0124.01-0|13.4|52.5`
    const parsed = parseFeaturesParam(wire)
    expect(parsed[0]?.sourceId).toBe(adlerChecksum(slugB))
    expect(serializeFeaturesParam(parsed)).toBe(wire)
  })
})
