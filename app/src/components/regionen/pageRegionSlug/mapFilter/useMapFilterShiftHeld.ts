import { getKeyStateTracker } from '@tanstack/react-hotkeys'
import { useSyncExternalStore } from 'react'
import { compactMapFilterParam } from './mapFilterParam'
import { useMapFilterParamValue } from './useMapFilterParam'

const textFieldSelector =
  'input:not([type=checkbox], [type=radio], [type=range]), textarea, [contenteditable]:not([contenteditable=false])'

/** Marks the inspector: next to the map the place where ⇧ works. */
export const mapFilterShiftZone = { 'data-map-filter-shift-zone': '' }

const zoneHoveredSelector = '.maplibregl-canvas-container:hover, [data-map-filter-shift-zone]:hover'

const subscribe = (onChange: () => void) => {
  const { unsubscribe } = getKeyStateTracker().store.subscribe(onChange)
  const events = ['pointerover', 'focusin', 'focusout'] as const
  for (const event of events) document.addEventListener(event, onChange)
  return () => {
    unsubscribe()
    for (const event of events) document.removeEventListener(event, onChange)
  }
}

// ⇧ first: without it no mouse move has to look at the page, and nothing renders.
const isShiftHeldForMap = () =>
  getKeyStateTracker().isKeyHeld('Shift') &&
  !document.activeElement?.matches(textFieldSelector) &&
  document.querySelector(zoneHoveredSelector) !== null

/**
 * Whether ⇧ is held to filter the map: with the mouse over the map or the inspector, and not while
 * typing in a text field.
 */
export const useMapFilterShiftHeld = () =>
  useSyncExternalStore(subscribe, isShiftHeldForMap, () => false)

/** Whether hovering an inspector value previews it: with ⇧, or once the map is filtered anyway. */
export const useInspectorPreviewsOnHover = () => {
  const isShiftHeld = useMapFilterShiftHeld()
  const param = useMapFilterParamValue()
  const isFiltered = compactMapFilterParam(param) !== undefined && !param.off
  return isShiftHeld || isFiltered
}
