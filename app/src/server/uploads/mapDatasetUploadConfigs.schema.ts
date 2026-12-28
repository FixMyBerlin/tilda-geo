import { z } from 'zod'
import { rangeConditionSchema } from '@/components/regionen/pageRegionSlug/modes/propertyFilter/propertyFilterCondition'
import { inspectorChartSchema } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/charts/inspectorChart.schema'
import {
  type InspectorRows,
  inspectorRowsSchema,
} from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/inspectorRows/inspectorRows.schema'
import { rowsFromDocumentedKeys } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/inspectorRows/legacyDocumentedKeys'
import type { Prisma } from '@/prisma/generated/client'
import type { StaticDatasetLayer } from '@/scripts/StaticDatasets/types'

const osmIdConfigSchema = z.union([
  z.object({ osmType: z.string(), osmId: z.string() }),
  z.object({ osmTypeId: z.string() }),
])

/**
 * `inspector.relatedTildaFeatures`: each property in `keys` holds TILDA feature ids separated by `;`,
 * e.g. `way/1;way/2/cycleway/left` (`tilda_ids` of the network matching).
 * Uploads stored before `keys` have `{ key: string }`; they read as `{ keys: [key] }` until re-uploaded.
 */
const inspectorRelatedTildaFeaturesSchema = z.union([
  z.object({ keys: z.array(z.string()) }),
  z.object({ key: z.string() }).transform(({ key }) => ({ keys: [key] })),
])

const legendIconTypes = z.enum(['symbol', 'line', 'border', 'circle', 'fill', 'heatmap', 'text'])

const legendSchema = z.object({
  id: z.string(),
  name: z.string(),
  desc: z.array(z.string()).optional(),
  /** Checked against `mapFilter` by `legendFilterProblems`. */
  filter: z
    .object({
      key: z.string(),
      condition: z.union([z.array(z.string()).min(1), rangeConditionSchema]),
    })
    .optional(),
  style: z.union([
    z.object({
      type: legendIconTypes.exclude(['line']),
      color: z.string(),
    }),
    z.object({
      type: z.literal('line'),
      color: z.string(),
      width: z.number().optional(),
      dasharray: z.array(z.number()).optional(),
    }),
  ]),
})

const inspectorEditorSchema = z.object({
  name: z.string(),
  idKey: z.string().optional(),
  urlTemplate: z.templateLiteral(['https://', z.string()]),
})

/** `enabled: true` may carry a large `translations` map — keep via looseObject. */
const inspectorEnabledSchema = z.looseObject({
  enabled: z.literal(true),
  rows: inspectorRowsSchema,
  documentedKeys: z.never().optional(),
  charts: z.never().optional(),
  editors: z.array(inspectorEditorSchema).optional(),
  disableTranslations: z.boolean().optional(),
  relatedTildaFeatures: inspectorRelatedTildaFeaturesSchema.optional(),
})

/** Deprecated form of stored static datasets. It reads as `rows` until the dataset is uploaded again. */
const inspectorLegacySchema = inspectorEnabledSchema
  .extend({
    rows: z.never().optional(),
    documentedKeys: z.union([z.array(z.string()), z.literal(false)]),
    charts: z.record(z.string(), inspectorChartSchema).optional(),
  })
  .transform(({ documentedKeys, charts, ...inspector }) => ({
    ...inspector,
    rows: rowsFromDocumentedKeys(documentedKeys, charts),
  }))

/**
 * How the map filter offers a tag: checkboxes (`enum`), checkboxes plus "other" (`mixed`, tables
 * only), checkboxes of the items of a value like `"a; b"` (`list`, static datasets only, see
 * `propertyFilterListItems`), a text it contains (`text`), a range slider (`number`). `ids` is an id
 * list like `"1;557"`; its entries are set from the inspector and not offered to add.
 */
export const mapFilterKeyKindSchema = z.enum(['enum', 'mixed', 'list', 'text', 'number', 'ids'])

export const staticDatasetMapFilterKindSchema = mapFilterKeyKindSchema.exclude(['mixed'])

/** The ends and the step of a range slider. */
export const mapFilterRangeSchema = z.object({
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
})

/** The `mapFilter` of a config as the upload script stores it, resolved against the data file. */
const staticDatasetMapFilterSchema = z.object({
  keys: z.array(
    z.discriminatedUnion('kind', [
      /**
       * `enum`: the distinct values of the data file, as the map compares them (`to-string`).
       * `list`: the distinct items of these values.
       */
      z.object({ key: z.string(), kind: z.enum(['enum', 'list']), values: z.array(z.string()) }),
      z.object({ key: z.string(), kind: z.literal('text') }),
      z.object({ key: z.string(), kind: z.literal('number'), range: mapFilterRangeSchema }),
      z.object({ key: z.string(), kind: z.literal('ids') }),
    ]),
  ),
})

export type StaticDatasetMapFilter = z.infer<typeof staticDatasetMapFilterSchema>

const inspectorSchema = z.union([
  inspectorEnabledSchema,
  inspectorLegacySchema,
  z.object({ enabled: z.literal(false) }),
])

/**
 * MapLibre layer specs are `StaticDatasetLayer` in TS (full paint/layout unions). Zod cannot
 * express those MapLibre types — validate id + type only; remaining keys stay via looseObject.
 */
const staticDatasetLayerSchema = z.looseObject({
  id: z.string(),
  type: z.enum(['fill', 'line', 'circle', 'symbol', 'heatmap']),
})

/**
 * One layer-config entry in `MapDatasetUpload.configs` (static-dataset `meta.ts` shape).
 * Known fields mirror StaticDatasets / mapData types; `z.looseObject()` keeps extra keys on the
 * configs JSON column.
 *
 * Exported entry type is declared explicitly — Zod 4 `looseObject` index signatures poison
 * `z.infer` field types (`title` → unknown, etc.).
 */
const mapDatasetUploadConfigEntrySchema = z.looseObject({
  pretitle: z.string().optional(),
  title: z.string(),
  subtitle: z.string().optional(),
  /** MapDatasetCategory.key (`groupKey/categoryKey`), or null/omit when uncategorized. */
  categoryKey: z.string().nullish(),
  description: z.string().optional(),
  subId: z.string().optional(),
  /** `MapDatasetUpload.styleGroups[].id`; see `styleGroupProblems`. */
  styleGroup: z.string().optional(),
  layers: z.array(staticDatasetLayerSchema).optional(),
  inspector: inspectorSchema.optional(),
  legends: z.array(legendSchema).nullish(),
  osmIdConfig: osmIdConfigSchema.nullish(),
  mapFilter: staticDatasetMapFilterSchema.optional(),
})

export const mapDatasetUploadConfigsSchema = z
  .array(mapDatasetUploadConfigEntrySchema)
  .transform((configs) => configs as MapDatasetUploadConfigs)

export type MapDatasetUploadConfigEntry = {
  pretitle?: string
  title: string
  subtitle?: string
  categoryKey?: string | null
  description?: string
  subId?: string
  styleGroup?: string
  layers?: StaticDatasetLayer[]
  inspector?:
    | { enabled: false }
    | {
        enabled: true
        rows: InspectorRows
        editors?: z.infer<typeof inspectorEditorSchema>[]
        disableTranslations?: boolean
        relatedTildaFeatures?: z.output<typeof inspectorRelatedTildaFeaturesSchema>
      }
  legends?: z.infer<typeof legendSchema>[] | null
  osmIdConfig?: z.infer<typeof osmIdConfigSchema> | null
  mapFilter?: StaticDatasetMapFilter
}

export type MapDatasetUploadConfigs = MapDatasetUploadConfigEntry[]

/** Fail-loud parse for DB reads and map transforms after the configs array CHECK constraint. */
export function parseMapDatasetUploadConfigs(json: unknown) {
  return mapDatasetUploadConfigsSchema.parse(json) satisfies MapDatasetUploadConfigs
}

/** Prisma `configs` column write — validated array, cast for Json input typing. */
export function mapDatasetUploadConfigsToPrismaJson(configs: MapDatasetUploadConfigs) {
  return configs as Prisma.InputJsonValue
}
