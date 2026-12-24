import { featureFilter } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import type { RegionDatasetUser } from '@/server/uploads/queries/getUploadsForRegion.server'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterTables } from './mapFilterDatasets.const'
import { mapFilterLayerFilter } from './mapFilterLayerFilters'
import {
  isMapFilterStaticId,
  mapFilterStaticDatasets,
  staticDatasetLegends,
} from './mapFilterStaticDatasets'

const dataset = (partial: Partial<RegionDatasetUser> = {}) =>
  ({
    id: 'infravelo-abstellanlagen',
    subId: undefined,
    title: 'Abstellanlagen',
    styleGroup: null,
    mapRenderFormat: 'geojson',
    layers: [{ id: 'punkte', type: 'circle', paint: {} }],
    inspector: { enabled: false },
    mapFilter: {
      keys: [
        { key: 'Bezirk', kind: 'enum', values: ['Mitte', 'Pankow'] },
        { key: 'Anzahl', kind: 'number', range: { min: 1, max: 348, step: 1 } },
        { key: 'Name', kind: 'text' },
      ],
    },
    ...partial,
  }) as RegionDatasetUser

const one = (partial: Partial<RegionDatasetUser> = {}) =>
  mapFilterStaticDatasets([dataset(partial)])[0]

describe('mapFilterStaticDatasets', () => {
  test('a dataset without a mapFilter is not filterable', () => {
    expect(mapFilterStaticDatasets([dataset({ mapFilter: undefined })])).toEqual([])
  })

  test('one filter per upload for all its configs, named like the dataset in the sidebar', () => {
    const [filterable, ...rest] = mapFilterStaticDatasets([
      dataset({
        subId: 'a',
        styleGroup: { key: 'u:g', position: 0, title: 'Abstellanlagen', pretitle: 'InfraVelo' },
      }),
      dataset({
        subId: 'b',
        styleGroup: { key: 'u:g', position: 0, title: 'Abstellanlagen', pretitle: 'InfraVelo' },
      }),
    ])
    expect(rest).toEqual([])
    expect(filterable).toMatchObject({
      id: 'static-infravelo-abstellanlagen',
      name: 'InfraVelo – Abstellanlagen',
      configs: [
        { sourceKey: 'infravelo-abstellanlagen--a', sourceLayer: undefined, minzoom: 0 },
        { sourceKey: 'infravelo-abstellanlagen--b', sourceLayer: undefined, minzoom: 0 },
      ],
    })
    expect(isMapFilterStaticId(filterable?.id ?? '')).toBe(true)
  })

  test('no table name looks like the id of a static dataset', () => {
    expect(mapFilterTables.filter((table) => isMapFilterStaticId(table.table))).toEqual([])
  })

  test('PMTiles are read from the layer "default"; a config shows from the lowest zoom of its layers', () => {
    const filterable = one({
      mapRenderFormat: 'pmtiles',
      mapRenderUrl: '/api/uploads/a.pmtiles',
      layers: [
        { id: 'a', type: 'circle', paint: {}, minzoom: 12 },
        { id: 'b', type: 'circle', paint: {}, minzoom: 10 },
      ],
    })
    expect(filterable?.configs[0]).toMatchObject({ sourceLayer: 'default', minzoom: 10 })
    expect(filterable?.renderedPmtilesUrl).toBe('/api/uploads/a.pmtiles')
    expect(one()?.renderedPmtilesUrl).toBeUndefined()
  })

  test('without translations the keys and values are their own labels', () => {
    const filterable = one()
    expect(filterable?.keys.map(({ key, kind, label }) => [key, kind, label])).toEqual([
      ['Bezirk', 'enum', 'Bezirk'],
      ['Anzahl', 'number', 'Anzahl'],
      ['Name', 'text', 'Name'],
    ])
    expect(filterable?.keys[0]?.values).toEqual([
      { value: 'Mitte', label: 'Mitte' },
      { value: 'Pankow', label: 'Pankow' },
    ])
    expect(filterable?.keys[1]).toMatchObject({
      format: 'number',
      range: { min: 1, max: 348, step: 1 },
    })
  })

  test('an id list has no values to offer', () => {
    const filterable = one({ mapFilter: { keys: [{ key: 'objectids', kind: 'ids' }] } })
    expect(filterable?.keys[0]).toMatchObject({ kind: 'ids', values: [] })
  })

  test('the translations of the dataset label keys and values; disableTranslations turns them off', () => {
    const translations = {
      'infravelo-abstellanlagen--Bezirk--key': 'Berliner Bezirk',
      'infravelo-abstellanlagen--Bezirk=Mitte': 'Bezirk Mitte',
    }
    const translated = one({ inspector: { enabled: true, rows: 'all', translations } })
    expect(translated?.keys[0]?.label).toBe('Berliner Bezirk')
    expect(translated?.keys[0]?.values).toEqual([
      { value: 'Mitte', label: 'Bezirk Mitte' },
      { value: 'Pankow', label: 'Pankow' },
    ])

    const raw = one({
      inspector: { enabled: true, rows: 'all', disableTranslations: true },
    })
    expect(raw?.keys[0]?.label).toBe('Bezirk')
  })
})

describe('mapFilterLayerFilter', () => {
  const filterable = one()
  const conditionsOf = (param: Parameters<typeof mapFilterConditions>[1]) =>
    mapFilterConditions(mapFilterKeyIndex(filterable?.keys ?? []), param)

  test('no filter without conditions', () => {
    expect(mapFilterLayerFilter(conditionsOf({}))).toBeUndefined()
  })

  test('matching and rest split the features, numbers stored as strings compare as numbers', () => {
    const layerFilter = mapFilterLayerFilter(
      conditionsOf({ Bezirk: ['Mitte'], Anzahl: { min: 10 } }),
    )
    if (!layerFilter) throw new Error('no layer filter')
    const test = (expression: Parameters<typeof featureFilter>[0], properties: object) =>
      featureFilter(expression, 'filter').filter(
        { zoom: 5 },
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a feature for the test, only its properties are read
        { type: 1, properties } as unknown as Parameters<
          ReturnType<typeof featureFilter>['filter']
        >[1],
      )
    const mitte24 = { Bezirk: 'Mitte', Anzahl: '24.0' }
    const mitte4 = { Bezirk: 'Mitte', Anzahl: '4.0' }
    const pankow24 = { Bezirk: 'Pankow', Anzahl: '24.0' }
    expect([mitte24, mitte4, pankow24].map((p) => test(layerFilter.matching, p))).toEqual([
      true,
      false,
      false,
    ])
    expect([mitte24, mitte4, pankow24].map((p) => test(layerFilter.rest, p))).toEqual([
      false,
      true,
      true,
    ])
  })
})

describe('staticDatasetLegends', () => {
  const style = { type: 'line' as const, color: '#E20026' }

  test('an entry with a filter sets it on its dataset, others stay plain', () => {
    const filter = { key: 'Bezirk', condition: ['Mitte'] }
    const legends = [
      { id: 'mitte', name: 'Mitte', style, filter },
      { id: 'rest', name: 'Rest', style },
    ]
    const result = staticDatasetLegends(dataset({ legends }))
    expect(result).toEqual([
      { id: 'mitte', name: 'Mitte', style, filter: { ...filter, table: one()?.id } },
      { id: 'rest', name: 'Rest', style },
    ])
  })
})
