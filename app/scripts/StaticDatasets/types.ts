import type {
  CircleLayerSpecification,
  FillLayerSpecification,
  HeatmapLayerSpecification,
  LineLayerSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl'
import type {
  FileMapDataSubcategoryStyleLegend,
  MapDataOsmIdConfig,
  MapDataSourceInspectorEditor,
} from '@/components/regionen/pageRegionSlug/mapData/types'
import type { InspectorCharts } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/charts/inspectorChart.schema'
import type { translations } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/translations/translations.const'

/** @desc How the map filter offers a property: checkboxes (`enum`), a text it contains (`text`), a range slider (`number`) */
export type StaticDatasetMapFilterKind = 'enum' | 'text' | 'number'

/** @desc A property of the data file the map filter offers, with optional overrides of what the upload script derives from the data */
export type StaticDatasetMapFilterKeyInput =
  | string
  | {
      key: string
      /** @desc Default: `number` when every value is a number (also as a string like `"24.0"`), `enum` for up to 30 distinct values, else `text` */
      kind?: StaticDatasetMapFilterKind
      /** @desc `number` only: the ends and the step of the slider. Default: derived from the values */
      min?: number
      max?: number
      step?: number
    }

/** @desc The map filter of a dataset as written in `meta.ts`: the properties of the data file that can be filtered */
export type StaticDatasetMapFilterInput = { keys: StaticDatasetMapFilterKeyInput[] }

/** @desc A property of the map filter as the upload script stores it with each config: everything the app needs is resolved */
export type StaticDatasetMapFilterKey = {
  key: string
  kind: StaticDatasetMapFilterKind
  /** @desc `enum`: the distinct values of the data file, as the map compares them (`to-string`) */
  values?: string[]
  /** @desc `number`: the ends and the step of the slider */
  range?: { min: number; max: number; step: number }
}

/** @desc The map filter of a dataset as stored with each config on `MapDatasetUpload.configs` */
export type StaticDatasetMapFilter = { keys: StaticDatasetMapFilterKey[] }

// a modified version of MapDataDatasetsSource from '../../src/regionen/[regionSlug]/_mapData/types'
type MapDataDatasetsSourceBase = {
  /** @desc Whenever we have one dataset multiple time, we need a subid to make them unique */
  subId?: string
  /**
   * @desc Main title in the sidebar: what distinguishes this entry from its neighbours. Without a
   * style group it is the row title; with a style group it is the radio label.
   */
  title: string
  layers: (
    | Omit<
        CircleLayerSpecification &
          Required<Pick<CircleLayerSpecification, 'paint'>> & { beforeId?: string },
        'source'
      >
    | Omit<
        FillLayerSpecification &
          Required<Pick<FillLayerSpecification, 'paint'>> & { beforeId?: string },
        'source'
      >
    | Omit<
        LineLayerSpecification &
          Required<Pick<LineLayerSpecification, 'paint'>> & {
            beforeId?: string
            /** @desc The direction arrows point against the geometry, e.g. for a counter direction. */
            reverseDirectionArrows?: boolean
          },
        'source'
      >
    | Omit<
        SymbolLayerSpecification &
          Required<Pick<SymbolLayerSpecification, 'paint' | 'layout'>> & { beforeId?: string },
        'source'
      >
    | Omit<
        HeatmapLayerSpecification &
          Required<Pick<HeatmapLayerSpecification, 'paint'>> & { beforeId?: string },
        'source'
      >
  )[]
}

export type StaticDatasetLayer = MapDataDatasetsSourceBase['layers'][number]

type MapDataDatasetsSource = MapDataDatasetsSourceBase & {
  /** @desc MapDatasetCategory.key for the region sidebar; labels and order live in DB. */
  categoryKey: string | null
  /**
   * @desc `id` of an entry in `styleGroups` at the meta.ts root. Configs of one group show as one
   * sidebar entry with a radio button per config (label: `title`, plus `subtitle`; first config =
   * default). Omit to show the config as its own entry.
   */
  styleGroup?: string
  /** @desc Small context line above `title`, shared by related datasets (source, network, district). Not used for style group members. */
  pretitle?: string
  /** @desc Small explanation line below `title`. Dates do not belong here, use `dataUpdatedNote`. */
  subtitle?: string
  description?: string
  osmIdConfig?: MapDataOsmIdConfig
  inspector:
    | ({
        enabled: true
        /** @desc Array of key strings OR `false` to list all available keys */
        documentedKeys: string[] | false
        editors?: MapDataSourceInspectorEditor[]
        /** @desc See `SidebarInspector/TagsTable/charts/README.md` */
        charts?: InspectorCharts
        /** @desc `key` = property with TILDA feature ids separated by `;` (e.g. `tilda_ids` of the network matching): OSM links, map highlight on hover */
        relatedTildaFeatures?: { key: string }
      } & (
        | { disableTranslations?: false; translations: typeof translations }
        | { disableTranslations: true; translations?: never }
      ))
    | {
        enabled: false
      }
  legends?: null | FileMapDataSubcategoryStyleLegend[]
}

// System layer variant - minimal properties, hidden from UI, always active
type MapDataDatasetsSourceSystemLayer = MapDataDatasetsSourceBase & {
  inspector: { enabled: false }
  categoryKey: undefined
  pretitle?: undefined
  subtitle?: undefined
  description?: undefined
  legends?: undefined
  styleGroup?: undefined
}

/** @desc One sidebar entry that bundles several configs (styles) of the same dataset file */
export type StaticDatasetStyleGroup = {
  /** @desc Speaking slug, e.g. `datensatz-b`; referenced by `configs[].styleGroup` */
  id: string
  /** @desc Small context line above the title of the sidebar entry */
  pretitle?: string
  /** @desc Title of the sidebar entry */
  title: string
  /** @desc Small explanation line below the title of the sidebar entry */
  subtitle?: string
}

export type MapDataSourceExternalRenderFormat = 'pmtiles' | 'geojson'

/**
 * File-level metadata — one value per dataset file, not per layer-config "Ansicht". Stored on
 * `MapDatasetUpload` columns and at the `meta.ts` root.
 */
export type MetaDataFileLevelMetadata = {
  /** @desc Entity that has to be named as creator (c) of the data on the map and at the dataset */
  attributionHtml: string
  /** @desc A link to the source or a description of how the data was created */
  dataSourceMarkdown?: string
  /** @desc Free-text dataset freshness label (e.g. `2024-11-13`) */
  dataUpdatedNote?: string
  /** @desc Licence shortcode */
  licence?:
    | undefined
    | 'ODbL'
    | 'CC Zero'
    | 'CC BY 2.0'
    | 'CC BY 3.0'
    | 'CC BY 4.0'
    | 'CC BY-SA 4.0'
    | 'CC BY-NC-SA 4.0'
    | 'DL-DE/ZERO-2.0' // https://www.govdata.de/dl-de/zero-2-0
    | 'DL-DE/BY-2.0' // https://www.govdata.de/dl-de/by-2-0
    | 'Alle Rechte vorbehalten' // Explicit proprietary licence
  /** @desc Are the data OSM compatible due to the licence itself or an explicit waiver */
  licenceOsmCompatible?: undefined | 'licence' | 'waiver' | 'no'
}

export type MetaDataUser = MetaDataFileLevelMetadata &
  (
    | {
        regions: string[]
        public: boolean
        /** @desc Hide download links from non-admin users. When true, only admins can see download links */
        hideDownloadLink?: boolean
        /** @desc System layers are hidden from UI but always active on the map. When false or undefined, configs must be user-selectable datasets. */
        systemLayer?: false | undefined
        /** @desc Data source type: source data local file from disk (Github) and S3 on the server */
        dataSourceType: 'local'
        /** @desc Change the tippecanoe settings  */
        geometricPrecision?: 'mask' | 'regular' | 'high' | null
        /** @desc Lowest zoom level of the PMTiles (tippecanoe `--minimum-zoom`). Default: 7. Lower it for datasets that should be visible for all of Germany (5) */
        minZoom?: number
        /** @desc Which file format to use for map rendering. Default: 'auto' (PMTiles for large files, GeoJSON for small) */
        mapRenderFormat?: 'pmtiles' | 'geojson' | 'auto'
        /** @desc The GeoJSON was already checked (e.g. once with the check on). Skips the GeoJSON check and writes the intermediate file without indentation, so very large files fit into memory. Default: false */
        geojsonPrevalidated?: boolean
        /** @desc Properties whose values, joined with `-`, form a readable feature id that survives re-uploads, e.g. for deep links. Without it, the id is a hash of the whole feature and changes with every edit. */
        featureIdKeys?: [string, ...string[]]
        /**
         * @desc Makes the dataset filterable in the map filter: names the properties of the data
         * file to filter by. The upload script reads the values from the file and stores the result
         * (`StaticDatasetMapFilter`) with every config. The filter applies to all configs of the
         * dataset. Omit = not filterable.
         */
        mapFilter?: StaticDatasetMapFilterInput
        /** @desc Configuration for user-selectable datasets */
        configs: MapDataDatasetsSource[]
        /** @desc Groups that `configs[].styleGroup` refers to; one sidebar entry per group */
        styleGroups?: StaticDatasetStyleGroup[]
      }
    | {
        regions: string[]
        public: boolean
        /** @desc Hide download links from non-admin users. When true, only admins can see download links */
        hideDownloadLink?: boolean
        /** @desc System layers are hidden from UI but always active on the map. When false or undefined, configs must be user-selectable datasets. */
        systemLayer?: false | undefined
        /** @desc Data source type: external URL and cached in Docker (file cache) */
        dataSourceType: 'external'
        /** @desc URL of the external data source */
        externalSourceUrl: string
        /** @desc Cache TTL in seconds (e.g., 86400 for daily, 3600 for hourly, 60 for minutely) */
        cacheTtlSeconds: number
        /** @desc File format of the external source. Must match the format available at externalSourceUrl. Cannot be 'auto' since format is fixed by external source. */
        mapRenderFormat: MapDataSourceExternalRenderFormat
        /** @desc Configuration for user-selectable datasets. External sources cannot be system layers. */
        configs: MapDataDatasetsSource[]
        /** @desc Groups that `configs[].styleGroup` refers to; one sidebar entry per group */
        styleGroups?: StaticDatasetStyleGroup[]
      }
  )

export type MetaDataSystemLayer = MetaDataFileLevelMetadata & {
  regions: string[]
  public: true
  hideDownloadLink: true
  /** @desc System layers are hidden from UI but always active on the map. When true, configs must be system layer configs. */
  systemLayer: true
  /** @desc Data source type: source data local file from disk (Github) and S3 on the server */
  dataSourceType: 'local'
  /** @desc Change the tippecanoe settings  */
  geometricPrecision?: 'mask' | 'regular' | 'high' | null
  /** @desc Lowest zoom level of the PMTiles (tippecanoe `--minimum-zoom`). Default: 7 */
  minZoom?: number
  /** @desc Which file format to use for map rendering. Default: 'auto' (PMTiles for large files, GeoJSON for small) */
  mapRenderFormat?: 'pmtiles' | 'geojson'
  /** @desc Configuration for system layers (masks, etc.) - minimal properties, always active */
  configs: MapDataDatasetsSourceSystemLayer[]
}

export type MetaData = MetaDataUser | MetaDataSystemLayer
