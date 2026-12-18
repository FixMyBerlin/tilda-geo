import { useMapFilterPreview } from './map-filter-preview-store'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterLayerFilter, mapFilterMinZoom } from './mapFilterLayerFilters'
import { useMapFilter } from './useMapFilter'
import { useMapFilterParamValue } from './useMapFilterParam'

/**
 * Per table on the map that the filter narrows, with a source the categories mount for it. None in
 * Summieren: it hides the categories and dims its own layers (`useCalculatorMapFilter`). A hovered
 * legend entry or inspector value (`useMapFilterPatch`) takes part here only: the map previews it,
 * the chips and counts stay with the link.
 */
export const useMapFilterLayerFilters = () => {
  const preview = useMapFilterPreview()
  const param = useMapFilterParamValue()
  return useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'tilda' || !dataset.active || !dataset.sourceKey) return []
    // The preview replaces the conditions on its tags.
    const previewed = preview?.[dataset.id]
    const conditions = previewed
      ? mapFilterConditions(mapFilterKeyIndex(dataset.keys), {
          ...param.by?.[dataset.id],
          ...previewed,
        })
      : dataset.conditions
    const minzoom = mapFilterMinZoom(dataset.table)
    const layerFilter = mapFilterLayerFilter(conditions, minzoom)
    return layerFilter
      ? [{ ...layerFilter, table: dataset.table, sourceKey: dataset.sourceKey, minzoom }]
      : []
  })
}

/** Per config of a static dataset on the map that the filter narrows. */
export const useMapFilterStaticLayerFilters = () =>
  useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'static') return []
    const layerFilter = mapFilterLayerFilter(dataset.conditions)
    return layerFilter ? dataset.activeConfigs.map((config) => ({ ...layerFilter, ...config })) : []
  })
