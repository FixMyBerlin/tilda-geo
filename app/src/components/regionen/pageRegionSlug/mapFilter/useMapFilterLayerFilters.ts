import { useMapFilterPreviewPatch } from './map-filter-preview-store'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterLayerFilter, mapFilterMinZoom } from './mapFilterLayerFilters'
import { type MapFilterDataset, useMapFilter } from './useMapFilter'
import { useMapFilterParamValue } from './useMapFilterParam'
import { useInspectorPreviewsOnHover } from './useMapFilterShiftHeld'

/**
 * The conditions the map shows for a dataset: the ones of the link, and in place of those on the
 * same tags the ones of the previewed legend entry or inspector value (`useMapFilterPatch`). Only
 * the map layers read them; the chips and counts stay with the link.
 */
const useConditionsOnMap = () => {
  const patch = useMapFilterPreviewPatch(useInspectorPreviewsOnHover())
  const param = useMapFilterParamValue()
  return (dataset: MapFilterDataset) => {
    const previewed = patch?.[dataset.id]
    if (!previewed) return dataset.conditions
    return mapFilterConditions(mapFilterKeyIndex(dataset.keys), {
      ...param.by?.[dataset.id],
      ...previewed,
    })
  }
}

/**
 * Per table on the map that the filter narrows, with a source the categories mount for it. None in
 * Summieren: it hides the categories and dims its own layers (`useCalculatorMapFilter`).
 */
export const useMapFilterLayerFilters = () => {
  const conditionsOnMap = useConditionsOnMap()
  return useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'tilda' || !dataset.active || !dataset.sourceKey) return []
    const minzoom = mapFilterMinZoom(dataset.table)
    const layerFilter = mapFilterLayerFilter(conditionsOnMap(dataset), minzoom)
    return layerFilter
      ? [{ ...layerFilter, table: dataset.table, sourceKey: dataset.sourceKey, minzoom }]
      : []
  })
}

/** Per config of a static dataset on the map that the filter narrows. */
export const useMapFilterStaticLayerFilters = () => {
  const conditionsOnMap = useConditionsOnMap()
  return useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'static') return []
    const layerFilter = mapFilterLayerFilter(conditionsOnMap(dataset))
    return layerFilter ? dataset.activeConfigs.map((config) => ({ ...layerFilter, ...config })) : []
  })
}
