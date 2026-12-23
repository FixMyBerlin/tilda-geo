import type { MapDataCategoryId } from '@/components/regionen/pageRegionSlug/mapData/mapDataCategories/MapDataCategoryId'
import type { SourceExportApiIdentifier } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/export/exportIdentifier'
import { exportApiIdentifier } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/export/exportIdentifier'
import { exportConfigs } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/exports/exports.const'
import type { ExportId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/exports/exports.const'
import type { SourcesId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import type { TableId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/tables.const'
import { hasExplicitTilesUrl } from '@/components/regionen/pageRegionSlug/mapData/types'
import {
  getCategoryData,
  getSourceData,
} from '@/components/regionen/pageRegionSlug/mapData/utils/getMapDataUtils'
import { getTopicDocTitle } from '@/data/topicDocs/inspector'

export type RegionForDatasetDerivation = {
  categories: MapDataCategoryId[]
  exports: null | [ExportId, ...ExportId[]]
}

const exportTableSet = new Set<SourceExportApiIdentifier>(exportApiIdentifier)
const exportTitleByTableName = new Map(exportConfigs.map((config) => [config.id, config.title]))

// Export tables without map tiles (e.g. `routing`) are never reached from a map source.
const isExportTableName = (
  tableId: TableId,
): tableId is Extract<SourceExportApiIdentifier, TableId> =>
  exportTableSet.has(tableId as SourceExportApiIdentifier)

const getTableNamesForSourceId = (
  sourceId: SourcesId,
  tableNamesReferencedByRegionExports: Set<string>,
) => {
  const source = getSourceData(sourceId)
  if (hasExplicitTilesUrl(source)) return []

  const tableNames = new Set<SourceExportApiIdentifier>()

  for (const tableId of source.tileTables) {
    if (!isExportTableName(tableId)) continue

    const isReferencedByAnyRegion = tableNamesReferencedByRegionExports.has(tableId)
    const hasTopicDoc = getTopicDocTitle(tableId) != null
    if (!isReferencedByAnyRegion && !hasTopicDoc) continue

    tableNames.add(tableId)
  }

  return Array.from(tableNames)
}

/** The name of a table, wherever it is offered as a download: the title of its topic doc. */
export const getDatasetLabel = (tableName: SourceExportApiIdentifier) => {
  return getTopicDocTitle(tableName) || exportTitleByTableName.get(tableName) || tableName
}

export type RegionDatasetFromCategories = {
  tableName: SourceExportApiIdentifier
  label: string
  isDownloadable: boolean
}

export const deriveRegionDatasetsFromCategories = (
  region: RegionForDatasetDerivation,
  allRegionExportTables: Iterable<string> = exportApiIdentifier,
): RegionDatasetFromCategories[] => {
  const tableNamesReferencedByRegionExports = new Set(allRegionExportTables)
  const tableNames = new Set<SourceExportApiIdentifier>()

  region.categories.forEach((categoryId) => {
    const categoryData = getCategoryData(categoryId)
    categoryData.subcategories.forEach((subcategory) => {
      const mappedTableNames = getTableNamesForSourceId(
        subcategory.sourceId,
        tableNamesReferencedByRegionExports,
      )
      mappedTableNames.forEach((tableName) => {
        tableNames.add(tableName)
      })
    })
  })

  const downloadableTables = region.exports ? new Set(region.exports) : new Set<string>()

  return Array.from(tableNames).map((tableName) => ({
    tableName,
    label: getDatasetLabel(tableName),
    isDownloadable: downloadableTables.has(tableName),
  }))
}

const allExportIds = exportConfigs.map((config) => config.id)

export const getExportIdsOrderedByRegionCategories = (
  categories: MapDataCategoryId[],
  catalogExportIds: readonly ExportId[] = allExportIds,
  allRegionExportTables: Iterable<string> = exportApiIdentifier,
) => {
  // Region writes only accept catalog ids; category tables without a catalog entry can't be saved.
  const catalogSet = new Set(catalogExportIds)
  const orderedFromCategories = deriveRegionDatasetsFromCategories(
    { categories, exports: null },
    allRegionExportTables,
  )
    .map((dataset) => dataset.tableName)
    .filter((tableName) => catalogSet.has(tableName))

  const orderedSet = new Set(orderedFromCategories)
  const remainder = catalogExportIds.filter((exportId) => !orderedSet.has(exportId))

  return [...orderedFromCategories, ...remainder]
}
