import { useMapFilterPreviewPatch } from './map-filter-preview-store'
import { mapFilterConditions, mapFilterKeyIndex } from './mapFilterConditions'
import { mapFilterLayerFilter, mapFilterMinZoom } from './mapFilterLayerFilters'
import { type MapFilterDataset, useMapFilter } from './useMapFilter'
import { useMapFilterParamValue } from './useMapFilterParam'
import { useInspectorPreviewsOnHover } from './useMapFilterShiftHeld'

/**
 * The conditions the map shows for a dataset: the ones of the link, and in place of those on the
 * same tags the ones of the previewed legend entry or inspector value (`useMapFilterPatch`). None
 * while the filter is paused, but an entry previews the filter without the pause, because a click
 * that sets it ends the pause. Only the map layers read them; the chips and counts stay with the
 * link.
 */
const useConditionsOnMap = () => {
  const patch = useMapFilterPreviewPatch(useInspectorPreviewsOnHover())
  const param = useMapFilterParamValue()
  const showsAll = !patch && param.off === true
  return (dataset: MapFilterDataset) => {
    if (showsAll) return []
    const previewed = patch?.[dataset.id]
    if (!previewed) return dataset.conditions
    return mapFilterConditions(mapFilterKeyIndex(dataset.keys), {
      ...param.by?.[dataset.id],
      ...previewed,
    })
  }
}

/** Per table on the map that the filter narrows. */
export const useMapFilterLayerFilters = () => {
  const conditionsOnMap = useConditionsOnMap()
  return useMapFilter().datasets.flatMap((dataset) => {
    if (dataset.kind !== 'tilda' || !dataset.active) return []
    const minzoom = mapFilterMinZoom(dataset.table)
    const layerFilter = mapFilterLayerFilter(conditionsOnMap(dataset), minzoom)
    return layerFilter ? [{ ...layerFilter, table: dataset.table, minzoom }] : []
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
