import { useEffect } from 'react'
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
 * Mouse handlers for inspector values that highlight features on the map while hovered. The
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

  return (highlight: InspectorHighlight) => ({
    onMouseEnter: () => setHovered(highlight),
    onMouseLeave: () => setHovered(null),
  })
}
