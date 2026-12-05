import { mapFilterLayerFilter, mapFilterMinZoom } from './mapFilterLayerFilters'
import { useMapFilter } from './useMapFilter'

/**
 * Per table on the map that the filter narrows, with a source the categories mount for it. None in
 * Summieren: it hides the categories and dims its own layers (`useCalculatorMapFilter`).
 */
export const useMapFilterLayerFilters = () =>
  useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'tilda' || !dataset.active || !dataset.sourceKey) return []
    const minzoom = mapFilterMinZoom(dataset.table)
    const layerFilter = mapFilterLayerFilter(dataset.conditions, minzoom)
    return layerFilter
      ? [{ ...layerFilter, table: dataset.table, sourceKey: dataset.sourceKey, minzoom }]
      : []
  })

/** Per config of a static dataset on the map that the filter narrows. */
export const useMapFilterStaticLayerFilters = () =>
  useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'static') return []
    const layerFilter = mapFilterLayerFilter(dataset.conditions)
    return layerFilter ? dataset.activeConfigs.map((config) => ({ ...layerFilter, ...config })) : []
  })
