import { useCategoriesConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/useCategoriesConfig'
import { useDataParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useDataParam'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { useRegion } from '@/components/regionen/pageRegionSlug/regionUtils/useRegion'
import { createSourceKeyTilda } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsTilda'
import { calculatorDatasetsForCategories } from '../modes/calculator/calculatorDatasets.const'
import { useCalculatorModeParam } from '../modes/calculator/useCalculatorModeParam'
import type { PropertyFilterCondition } from '../modes/propertyFilter/propertyFilterCondition'
import { useCurrentMode } from '../modes/useCurrentMode'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterTablesForCategories } from './mapFilterDatasets.const'
import { type MapFilterKey, mapFilterKeysOfTable } from './mapFilterKeys'
import { mapFilterMinZoom } from './mapFilterLayerFilters'
import { mapFilterStaticDatasets } from './mapFilterStaticDatasets'
import { useMapFilterParam } from './useMapFilterParam'

/**
 * The tables that are on the map: the tile layers of the styles that are switched on. A source can
 * serve several tables, so the source of a subcategory does not say which of them is shown. Per
 * table the lowest zoom a layer of it shows from (parking lines from 14, the sum per side of the
 * street below) and a source that is mounted for it, so the grey layer uses tiles that are loaded
 * anyway. Summieren hides the categories and shows the tables of its dataset with its own sources.
 */
const useTablesOnMap = (categoryIds: Parameters<typeof calculatorDatasetsForCategories>[0]) => {
  const { categoriesConfig } = useCategoriesConfig()
  const { isCalculator } = useCurrentMode()
  const { calculatorMode } = useCalculatorModeParam()
  const layers = isCalculator
    ? (() => {
        const calculatorDatasets = calculatorDatasetsForCategories(categoryIds)
        const dataset =
          calculatorDatasets.find((candidate) => candidate.id === calculatorMode.key) ??
          calculatorDatasets[0]
        return (dataset?.parts ?? []).flatMap((part) =>
          part.layers.map((layer) => ({ layer, sourceKey: undefined })),
        )
      })()
    : (categoriesConfig ?? [])
        .filter((category) => category.active)
        .flatMap((category) =>
          category.subcategories.flatMap((subcategory) =>
            subcategory.styles
              .filter((style) => style.active)
              .flatMap((style) => style.layers ?? [])
              .map((layer) => ({
                layer,
                sourceKey: createSourceKeyTilda(category.id, subcategory.sourceId, subcategory.id),
              })),
          ),
        )
  const tables = new Map<string, { minzoom: number; sourceKey: string | undefined }>()
  for (const { layer, sourceKey } of layers) {
    const minzoom = layer.minzoom ?? 0
    const known = tables.get(layer['source-layer'])
    tables.set(layer['source-layer'], {
      minzoom: Math.min(known?.minzoom ?? minzoom, minzoom),
      sourceKey: known?.sourceKey ?? sourceKey,
    })
  }
  return tables
}

/** The datasets of the region the map filter can narrow: tables first, then static datasets. */
export const useMapFilter = () => {
  const region = useRegion()
  const { mapFilter, updateMapFilterParam } = useMapFilterParam()
  const tablesOnMap = useTablesOnMap(region.categories)
  const { dataParam } = useDataParam()
  const { data: regionDatasets } = useRegionDatasetsQuery()

  const conditionsOf = (id: string, keys: MapFilterKey[]) =>
    mapFilterConditions(mapFilterKeyIndex(keys), mapFilter.by?.[id])

  const tildaDatasets = mapFilterTablesForCategories(region.categories).map((table) => {
    const keys = mapFilterKeysOfTable(table)
    const onMap = tablesOnMap.get(table.table)
    return {
      id: table.table,
      name: table.name,
      kind: 'tilda' as const,
      table,
      sourceKey: onMap?.sourceKey,
      keys,
      conditions: conditionsOf(table.table, keys),
      active: onMap !== undefined,
      // Below it the map does not draw the table, or not with the tags the filter reads.
      minzoom: Math.max(mapFilterMinZoom(table), onMap?.minzoom ?? 0),
    }
  })

  const staticDatasets = mapFilterStaticDatasets(regionDatasets).map((dataset) => {
    const activeConfigs = dataset.configs.filter(
      (config) => dataParam?.includes(config.sourceKey) ?? false,
    )
    return {
      ...dataset,
      kind: 'static' as const,
      activeConfigs,
      conditions: conditionsOf(dataset.id, dataset.keys),
      active: activeConfigs.length > 0,
      minzoom: 0,
    }
  })

  const datasets = [...tildaDatasets, ...staticDatasets]

  /** `undefined` removes the condition. */
  const setCondition = (
    datasetId: string,
    key: string,
    condition: PropertyFilterCondition | undefined,
  ) =>
    updateMapFilterParam((current) => {
      const { [key]: _removed, ...rest } = current.by?.[datasetId] ?? {}
      return {
        by: {
          ...current.by,
          [datasetId]: condition === undefined ? rest : { ...rest, [key]: condition },
        },
      }
    })

  const clearAllConditions = () => updateMapFilterParam(() => ({}))

  return { datasets, setCondition, clearAllConditions }
}

export type MapFilterDataset = ReturnType<typeof useMapFilter>['datasets'][number]
