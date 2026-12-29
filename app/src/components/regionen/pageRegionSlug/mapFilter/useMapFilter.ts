import { useCategoriesConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/useCategoriesConfig'
import { useDataParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useDataParam'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { useRegion } from '@/components/regionen/pageRegionSlug/regionUtils/useRegion'
import { calculatorDatasetsForCategories } from '../modes/calculator/calculatorDatasets.const'
import { useCalculatorModeParam } from '../modes/calculator/useCalculatorModeParam'
import type { PropertyFilterCondition } from '../modes/propertyFilter/propertyFilterCondition'
import { useCurrentMode } from '../modes/useCurrentMode'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterTablesForCategories } from './mapFilterDatasets.const'
import { type MapFilterKey, mapFilterKeysOfTable } from './mapFilterKeys'
import { mapFilterMinZoom } from './mapFilterLayerFilters'
import { compactMapFilterParam } from './mapFilterParam'
import { mapFilterStaticDatasets } from './mapFilterStaticDatasets'
import { useMapFilterParam } from './useMapFilterParam'

/**
 * The tables that are on the map: the tile layers of the styles that are switched on. A source can
 * serve several tables, so the source of a subcategory does not say which of them is shown. Per
 * table the lowest zoom a layer of it shows from (parking lines from 14, the sum per side of the
 * street below). Summieren hides the categories and shows the tables of its dataset.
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
        return (dataset?.parts ?? []).flatMap((part) => part.layers)
      })()
    : (categoriesConfig ?? [])
        .filter((category) => category.active)
        .flatMap((category) =>
          category.subcategories.flatMap((subcategory) =>
            subcategory.styles
              .filter((style) => style.active)
              .flatMap((style) => style.layers ?? []),
          ),
        )
  const minzoomByTable = new Map<string, number>()
  for (const layer of layers) {
    const minzoom = layer.minzoom ?? 0
    const table = layer['source-layer']
    minzoomByTable.set(table, Math.min(minzoomByTable.get(table) ?? minzoom, minzoom))
  }
  return minzoomByTable
}

/**
 * The datasets of the region the map filter can narrow: tables first, then static datasets. Their
 * conditions are the ones that are set, also while the filter is paused.
 */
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
    const minzoomOnMap = tablesOnMap.get(table.table)
    return {
      id: table.table,
      name: table.name,
      kind: 'tilda' as const,
      table,
      keys,
      conditions: conditionsOf(table.table, keys),
      active: minzoomOnMap !== undefined,
      // Below it the map does not draw the table, or not with the tags the filter reads.
      minzoom: Math.max(mapFilterMinZoom(table), minzoomOnMap ?? 0),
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

  return {
    datasets,
    setCondition,
    clearAllConditions,
    paused: compactMapFilterParam(mapFilter)?.off === true,
  }
}

export type MapFilterDataset = ReturnType<typeof useMapFilter>['datasets'][number]
