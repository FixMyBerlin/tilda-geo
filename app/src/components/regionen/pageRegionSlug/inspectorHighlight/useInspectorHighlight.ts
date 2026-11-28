import { type FocusEvent, useEffect } from 'react'
import { create } from 'zustand'
import type { InspectorHighlight } from './inspectorHighlight'

type Store = {
  hovered: InspectorHighlight | null
  actions: {
    setHovered: (hovered: InspectorHighlight | null) => void
  }
}

const useInspectorHighlightStore = create<Store>()((set) => ({
  hovered: null,
  actions: {
    setHovered: (hovered) => set({ hovered }),
  },
}))

export const useHoveredInspectorHighlight = () =>
  useInspectorHighlightStore((state) => state.hovered)

const useInspectorHighlightActions = () => useInspectorHighlightStore((state) => state.actions)

/**
 * Mouse and focus handlers for inspector values that highlight features on the map while hovered. The
 * highlight is cleared when the row unmounts, e.g. when another feature is inspected while a
 * value is still hovered.
 */
export const useInspectorHighlightHover = () => {
  const { setHovered } = useInspectorHighlightActions()

  useEffect(
    function clearHoveredOnUnmount() {
      return () => setHovered(null)
    },
    [setHovered],
  )

  /**
   * `leaveTo` restores the highlight of a surrounding element when the mouse leaves a nested one. Focus
   * events bubble, so they stop at the focused element; the next focused element sets its own highlight.
   */
  return (highlight: InspectorHighlight, leaveTo: InspectorHighlight | null = null) => ({
    onMouseEnter: () => setHovered(highlight),
    onMouseLeave: () => setHovered(leaveTo),
    onFocus: (event: FocusEvent) => {
      event.stopPropagation()
      setHovered(highlight)
    },
    onBlur: (event: FocusEvent) => {
      event.stopPropagation()
      setHovered(null)
    },
  })
}
