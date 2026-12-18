import type React from 'react'
import { useEffect } from 'react'
import { useMapFilterPreviewActions } from './map-filter-preview-store'
import {
  isMapFilterPatchSet,
  type MapFilterPatch,
  mapFilterPatchId,
  toggleMapFilterPatch,
} from './mapFilterPatch'
import { useMapFilter } from './useMapFilter'
import { useMapFilterParam } from './useMapFilterParam'

/**
 * A legend entry or inspector value as a map filter: a mouse over it or keyboard focus previews the
 * patch on the map, a click toggles it in the `filter` param and ends the preview, so the map shows
 * the result. Touch has no hover, so a tap only toggles. The preview also ends on unmount.
 */
export const useMapFilterPatch = (patch: MapFilterPatch) => {
  const { mapFilter, updateMapFilterParam } = useMapFilterParam()
  const { hovered, left } = useMapFilterPreviewActions()
  const id = mapFilterPatchId(patch)

  useEffect(
    function endPreviewOnUnmount() {
      return () => left(id)
    },
    [id, left],
  )

  return {
    isSet: isMapFilterPatchSet(mapFilter, patch),
    toggle: () => {
      left(id)
      updateMapFilterParam((current) => toggleMapFilterPatch(current, patch))
    },
    previewProps: {
      onPointerEnter: (event: React.PointerEvent) => {
        if (event.pointerType === 'mouse') hovered(patch)
      },
      onPointerLeave: () => left(id),
      onFocus: (event: React.FocusEvent<HTMLElement>) => {
        // A click focuses the button too; only keyboard focus previews.
        if (event.currentTarget.matches(':focus-visible')) hovered(patch)
      },
      onBlur: () => left(id),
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
