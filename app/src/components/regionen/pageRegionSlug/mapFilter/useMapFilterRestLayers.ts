import { useCategoriesConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/useCategoriesConfig'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { wrapFilterWithAll } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/filterUtils/wrapFilterWithAll'
import { getSourceData } from '@/components/regionen/pageRegionSlug/mapData/utils/getMapDataUtils'
import { createSourceKeyStaticDatasets } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { useCurrentMode } from '../modes/useCurrentMode'
import { mapFilterRestLayers } from './mapFilterRestLayers'
import { tildaStyledLayersOnMap } from './mapFilterStyledLayers'
import {
  useMapFilterLayerFilters,
  useMapFilterStaticLayerFilters,
} from './useMapFilterLayerFilters'
import { useMapFilterParamValue } from './useMapFilterParam'

/**
 * The grey layers of what the map filter rules out. None when it is hidden, and none for the tables
 * in Summieren: it hides the categories and dims its own layers (`useCalculatorMapFilter`).
 */
export const useMapFilterRestLayers = () => {
  const { unmatched } = useMapFilterParamValue()
  const layerFilters = useMapFilterLayerFilters()
  const staticLayerFilters = useMapFilterStaticLayerFilters()
  const { categoriesConfig } = useCategoriesConfig()
  const { data: regionDatasets } = useRegionDatasetsQuery()
  const { isCalculator } = useCurrentMode()

  if (unmatched === 'hidden') return []

  const styled =
    isCalculator || layerFilters.length === 0 ? [] : tildaStyledLayersOnMap(categoriesConfig ?? [])
  const tildaLayers = styled.flatMap(({ source, sourceId, sourceLayer, layers }) => {
    const layerFilter = layerFilters.find(({ table }) => table.table === sourceLayer)
    if (!layerFilter) return []
    const { rest, minzoom } = layerFilter
    return mapFilterRestLayers({
      source,
      sourceLayer,
      layers,
      rest,
      minzoom,
      interactive: getSourceData(sourceId).inspector.enabled,
    })
  })

  const staticLayers = staticLayerFilters.flatMap(({ sourceKey, sourceLayer, rest }) => {
    const dataset = regionDatasets.find(
      ({ id, subId }) => createSourceKeyStaticDatasets(id, subId) === sourceKey,
    )
    if (!dataset) return []
    return mapFilterRestLayers({
      source: sourceKey,
      sourceLayer,
      layers: dataset.layers.map((layer) => ({
        ...layer,
        filter: wrapFilterWithAll(layer.filter),
      })),
      rest,
      minzoom: 0,
      interactive: dataset.inspector.enabled,
    })
  })

  return [...tildaLayers, ...staticLayers]
}
