import { featureFilter } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import {
  buildTildaLayerProps,
  isTildaStyleLayer,
} from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/buildTildaLayerProps'
import { layerVisibility } from '@/components/regionen/pageRegionSlug/Map/utils/layerVisibility'
import { categories } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/categories.const'
import { sources } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import topicDocs from '@/data/generated/topicDocs/mapFilterTables.gen'
import { mapFilterTables } from './mapFilterDatasets.const'
import { mapFilterKeysOfTable } from './mapFilterKeys'
import { mapFilterLayerFilter, mapFilterMinZoom } from './mapFilterLayerFilters'

const bikelanes = mapFilterTables.find((table) => table.table === 'bikelanes')
if (!bikelanes) throw new Error('table bikelanes is missing')

describe('mapFilterLayerFilter', () => {
  test('no filter for a table the conditions do not narrow', () => {
    expect(mapFilterLayerFilter([])).toBeUndefined()
  })

  test('below the zoom the tiles hold the tag the styled layers keep everything', () => {
    expect(mapFilterMinZoom(bikelanes)).toBe(9)
    const layerFilter = mapFilterLayerFilter(
      [{ kind: 'values', key: 'surface', values: ['asphalt'], other: false, documented: [] }],
      9,
    )
    expect(layerFilter?.matching.slice(0, 2)).toEqual(['any', ['<', ['zoom'], 9]])
    expect(layerFilter?.rest[0]).toBe('!')
  })
})

describe('the layers of the map styles', () => {
  const matching = mapFilterLayerFilter(
    [{ kind: 'values', key: 'surface', values: ['asphalt'], other: true, documented: ['asphalt'] }],
    9,
  )?.matching

  test('every layer filter can be combined with the filter of the map mode', () => {
    const broken: string[] = []
    for (const category of categories) {
      for (const subcategory of category.subcategories) {
        for (const style of subcategory.styles) {
          for (const layer of style.layers?.filter(isTildaStyleLayer) ?? []) {
            const layerProps = buildTildaLayerProps({
              layer,
              layerId: layer.id,
              sourceKey: 'source',
              visibility: layerVisibility(true),
              debugLayerStyles: false,
              backgroundId: 'default',
              position: 'landuse',
              featureFilter: matching,
            })
            try {
              featureFilter(layerProps.filter, 'filter')
            } catch (error) {
              broken.push(
                `${category.id} / ${subcategory.id} / ${style.id} / ${layer.id}: ${String(error)}`,
              )
            }
          }
        }
      }
    }
    expect(broken).toEqual([])
  })
})

describe('mapFilterTables', () => {
  test('a table is listed once', () => {
    const tables = mapFilterTables.map((table) => table.table)
    expect(new Set(tables).size).toBe(tables.length)
  })

  test('every table with `mapFilter` in its topic doc is in the tiles of a source', () => {
    expect(mapFilterTables.map((table) => table.table).sort()).toEqual(
      Object.keys(topicDocs).sort(),
    )
  })

  test('a shadow table is in the tiles of its table and not offered', () => {
    for (const { sourceId, shadowTable } of mapFilterTables) {
      if (!shadowTable) continue
      const source = sources.find((candidate) => candidate.id === sourceId)
      expect(source?.tileTables).toContain(shadowTable)
      expect(mapFilterTables.map((table) => table.table)).not.toContain(shadowTable)
    }
  })

  test('every table has tags to filter by', () => {
    for (const table of mapFilterTables) {
      expect(mapFilterKeysOfTable(table).length, table.table).toBeGreaterThan(0)
    }
  })

  test('sub-keys are listed below their tag', () => {
    const keys = mapFilterKeysOfTable(bikelanes)
    const surface = keys.find((entry) => entry.key === 'surface')
    expect(surface?.subKeys.map((entry) => entry.key)).toEqual([
      'surface_source',
      'surface_confidence',
    ])
    expect(keys.some((entry) => entry.key === 'surface_source')).toBe(false)
  })
})
