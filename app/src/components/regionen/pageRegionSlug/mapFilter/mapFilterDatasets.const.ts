import type { z } from 'zod'
import { categories } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/categories.const'
import type { MapDataCategoryId } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/MapDataCategoryId'
import {
  sources,
  type SourcesId,
} from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import type { TableId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/tables.const'
import type { mapFilterRangeSchema } from '@/server/uploads/mapDatasetUploadConfigs.schema'

export type MapFilterGeometry = 'line' | 'area' | 'point'

export type MapFilterRange = z.infer<typeof mapFilterRangeSchema>

type MapFilterKeyOverride = {
  hide?: true
  /** Offered although the topic doc marks it as a tag for rendering or processing. */
  show?: true
  /** Filtered as text although the topic doc lists values: the data holds more than those. */
  kind?: 'text'
  range?: MapFilterRange
}

type MapFilterTableConfig = {
  /** The table in the database; also its layer in the tiles of its source and its id in the URL. */
  table: TableId
  name: string
  /** The topic doc that describes the tags, where it is not the one of `table`. */
  docTable?: string
  geometry: MapFilterGeometry
  keys?: Record<string, MapFilterKeyOverride>
}

export type MapFilterTable = MapFilterTableConfig & { sourceId: SourcesId }

/**
 * `condition_category` holds the restriction with its times and limits
 * (`mixed (Mo-Fr 09:00-20:00)`), so it is searched as text; its documented values are the
 * values of `condition_category_primary`.
 */
const parkingConditionKeys = {
  condition_category: { kind: 'text' },
  condition_category_primary: { show: true },
} satisfies MapFilterTableConfig['keys']

/** The width of the road is the default of 10 m in nearly every row, so it says nothing. */
const parkingRoadWidthKeys = {
  road_width: { hide: true },
  road_width_source: { hide: true },
  road_width_confidence: { hide: true },
} satisfies MapFilterTableConfig['keys']

const parkingRanges = {
  area: { range: { min: 0, max: 2000, step: 10 } },
  capacity: { range: { min: 0, max: 150, step: 1 } },
} satisfies MapFilterTableConfig['keys']

const mapFilterTableConfigs: MapFilterTableConfig[] = [
  { table: 'bikelanes', name: 'Radinfrastruktur', geometry: 'line' },
  {
    table: 'roads',
    name: 'Straßen',
    geometry: 'line',
    keys: { width: { range: { min: 0, max: 20, step: 0.5 } } },
  },
  {
    table: 'roadsPathClasses',
    name: 'Wege',
    geometry: 'line',
    keys: { width: { range: { min: 0, max: 20, step: 0.5 } } },
  },
  {
    table: 'highwayAreas',
    name: 'Verkehrsflächen',
    geometry: 'area',
    keys: { area: { range: { min: 0, max: 25_000, step: 250 } } },
  },
  {
    table: 'bikelanesPresence',
    name: 'Vollständigkeit Radinfrastruktur',
    geometry: 'line',
  },
  { table: 'bikeSuitability', name: 'Fahrradfreundlichkeit', geometry: 'line' },
  { table: 'bikeroutes', name: 'Radrouten', geometry: 'line' },
  { table: 'trafficSigns', name: 'Verkehrszeichen', geometry: 'point' },
  {
    table: 'parkings',
    name: 'Parken im Straßenraum',
    geometry: 'line',
    keys: {
      ...parkingConditionKeys,
      ...parkingRoadWidthKeys,
      ...parkingRanges,
      length: { range: { min: 0, max: 200, step: 5 } },
    },
  },
  {
    table: 'off_street_parking_areas',
    name: 'Parkflächen abseits der Straße',
    geometry: 'area',
    keys: { ...parkingConditionKeys, ...parkingRanges },
  },
  {
    table: 'parkings_no',
    name: 'Parkverbote',
    geometry: 'line',
    keys: {
      ...parkingConditionKeys,
      ...parkingRoadWidthKeys,
      area: { range: { min: 0, max: 600, step: 5 } },
    },
  },
  {
    table: 'parkings_cutouts',
    name: 'Parkraum: Aussparungen',
    geometry: 'area',
    keys: {
      buffer_radius: { range: { min: 0, max: 20, step: 0.5 } },
      radius: { range: { min: 0, max: 20, step: 0.5 } },
    },
  },
  { table: 'bicycleParking_points', name: 'Fahrradstellplätze (Punkte)', geometry: 'point' },
  {
    table: 'bicycleParking_areas',
    name: 'Fahrradstellplätze (Flächen)',
    docTable: 'bicycleParking_points',
    geometry: 'area',
  },
  { table: 'poiClassification', name: 'Zielorte', geometry: 'point' },
  {
    table: 'places',
    name: 'Orte',
    geometry: 'point',
    // Filled for a handful of places only.
    keys: { capital: { hide: true }, admin_level: { hide: true } },
  },
  { table: 'publicTransport', name: 'ÖPNV-Haltepunkte', geometry: 'point' },
  { table: 'barrierLines', name: 'Barrieren (Linien)', geometry: 'line' },
  {
    table: 'barrierAreas',
    name: 'Barrieren (Flächen)',
    geometry: 'area',
    keys: { area: { range: { min: 0, max: 3_000_000, step: 10_000 } } },
  },
  { table: 'landuse', name: 'Flächennutzung', geometry: 'area' },
  { table: 'boundaries', name: 'Grenzen', geometry: 'area' },
]

const sourceIdOfTable = (table: TableId) => {
  const source = sources.find((candidate) => candidate.tileTables?.includes(table))
  if (!source) throw new Error(`mapFilterTables: no source serves the table ${table}`)
  return source.id
}

export const mapFilterTables: MapFilterTable[] = mapFilterTableConfigs.map((config) => ({
  ...config,
  sourceId: sourceIdOfTable(config.table),
}))

/** The tables whose source one of the categories uses. */
export const mapFilterTablesForCategories = (categoryIds: MapDataCategoryId[]) => {
  const sourceIds = new Set(
    categories
      .filter((category) => categoryIds.includes(category.id))
      .flatMap((category) => category.subcategories.map((subcategory) => subcategory.sourceId)),
  )
  return mapFilterTables.filter((table) => sourceIds.has(table.sourceId))
}
