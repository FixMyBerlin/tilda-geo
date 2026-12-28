import type { z } from 'zod'
import { categories } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/categories.const'
import type { MapDataCategoryId } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/MapDataCategoryId'
import { sources } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import type { TableId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/tables.const'
import generatedTopicDocs from '@/data/generated/topicDocs/mapFilterTables.gen'
import type { TopicDocAttributeFormat, TopicDocGeometry } from '@/data/topicDocs/schema'
import type {
  mapFilterKeyKindSchema,
  mapFilterRangeSchema,
} from '@/server/uploads/mapDatasetUploadConfigs.schema'

export type MapFilterRange = z.infer<typeof mapFilterRangeSchema>

/** Without labels: those are in the inspector translations of the source. */
export type MapFilterTopicDocKey = {
  readonly key: string
  readonly kind: z.infer<typeof mapFilterKeyKindSchema>
  readonly format: TopicDocAttributeFormat
  /** The documented values (`enum`, `mixed`). */
  readonly values?: ReadonlyArray<string>
  readonly range?: MapFilterRange
  /**
   * The topic doc that lists values of a tag that is searched as text: the search reads the
   * stored value, the doc translates it.
   */
  readonly valuesDocTable?: string
  /** `<key>_source` and `<key>_confidence`, set in the chip of their tag. */
  readonly subKeys?: ReadonlyArray<MapFilterTopicDocKey>
}

/**
 * The tables with `mapFilter: true` in their topic doc and how each of their tags is filtered,
 * resolved by the build (`scripts/topic-docs-build/mapFilter.ts`).
 */
export type MapFilterTopicDocs = Partial<
  Record<
    TableId,
    {
      readonly title: string
      readonly geometry: TopicDocGeometry
      /** The table with `shadowOf` this one: drawn below it and filtered with it. */
      readonly shadowTable?: TableId
      readonly keys: ReadonlyArray<MapFilterTopicDocKey>
    }
  >
>

const topicDocs: MapFilterTopicDocs = generatedTopicDocs

/** The tables the filter offers, in the order of `sources`. */
export const mapFilterTables = sources.flatMap((source) =>
  (source.tileTables ?? []).flatMap((table) => {
    const topicDoc = topicDocs[table]
    return topicDoc
      ? [
          {
            /** The table in the database; also its layer in the tiles and its id in the URL. */
            table,
            shadowTable: topicDoc.shadowTable,
            name: topicDoc.title,
            geometry: topicDoc.geometry,
            keys: topicDoc.keys,
            sourceId: source.id,
          },
        ]
      : []
  }),
)

export type MapFilterTable = (typeof mapFilterTables)[number]

/** The tables whose source one of the categories uses. */
export const mapFilterTablesForCategories = (categoryIds: MapDataCategoryId[]) => {
  const sourceIds = new Set(
    categories
      .filter((category) => categoryIds.includes(category.id))
      .flatMap((category) => category.subcategories.map((subcategory) => subcategory.sourceId)),
  )
  return mapFilterTables.filter((table) => sourceIds.has(table.sourceId))
}
