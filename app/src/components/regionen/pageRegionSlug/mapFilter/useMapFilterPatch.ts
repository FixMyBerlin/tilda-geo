import type React from 'react'
import { useEffect } from 'react'
import { type MapFilterPreviewOn, useMapFilterPreviewActions } from './map-filter-preview-store'
import {
  isMapFilterPatchSet,
  type MapFilterPatch,
  mapFilterPatchId,
  toggleMapFilterPatch,
} from './mapFilterPatch'
import { useMapFilter } from './useMapFilter'
import { useMapFilterParam } from './useMapFilterParam'

/**
 * A legend entry or inspector value as a map filter: the mouse over it (`hoverProps`) previews
 * the patch on the map, `toggle` sets or removes it in the `filter` param and ends the preview, so
 * the map shows the result. Touch and keyboard only toggle. The preview also ends on unmount.
 */
export const useMapFilterPatch = (
  patch: MapFilterPatch,
  { previewOn }: { previewOn: MapFilterPreviewOn },
) => {
  const { mapFilter, updateMapFilterParam } = useMapFilterParam()
  const { hover, leave, toggled } = useMapFilterPreviewActions()
  const id = mapFilterPatchId(patch)

  useEffect(
    function endPreviewOnUnmount() {
      return () => leave(id)
    },
    [id, leave],
  )

  return {
    isSet: isMapFilterPatchSet(mapFilter, patch),
    toggle: () => {
      toggled()
      updateMapFilterParam((current) => toggleMapFilterPatch(current, patch))
    },
    hoverProps: {
      onPointerEnter: (event: React.PointerEvent) => {
        if (event.pointerType === 'mouse') hover(patch, previewOn)
      },
      onPointerLeave: () => leave(id),
    },
  }
}

/**
 * The patch that filters every table on the map that has the tag, e.g. `route_relations` on bike
 * lanes, roads and paths. Empty when no such table is on the map.
 */
export const useMapFilterPatchOnMap = () => {
  const { datasets } = useMapFilter()
  return (key: string, values: string[]): MapFilterPatch =>
    Object.fromEntries(
      datasets
        .filter((dataset) => dataset.kind === 'tilda' && dataset.active)
        .filter((dataset) => dataset.keys.some((filterKey) => filterKey.key === key))
        .map((dataset) => [dataset.id, { [key]: values }]),
    )
}
