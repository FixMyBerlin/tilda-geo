import { create } from 'zustand'
import { type MapFilterPatch, mapFilterPatchId } from './mapFilterPatch'

/**
 * What starts the preview. `hover` is for an entry that is only there to filter. `shift` is for an
 * inspector value whose click has its own meaning, see `useInspectorPreviewsOnHover`.
 */
export type MapFilterPreviewOn = 'hover' | 'shift'

type MapFilterPreviewStore = {
  /** The entry under the mouse. */
  hovered: { id: string; patch: MapFilterPatch; previewOn: MapFilterPreviewOn } | null
  actions: {
    hover: (patch: MapFilterPatch, previewOn: MapFilterPreviewOn) => void
    /** Ends only the preview of this patch (`mapFilterPatchId`), so a late leave keeps another. */
    leave: (id: string) => void
    /** Ends the preview, so the map shows the filter just set or removed. */
    toggled: () => void
  }
}

const useMapFilterPreviewStore = create<MapFilterPreviewStore>()((set) => ({
  hovered: null,
  actions: {
    hover: (patch, previewOn) =>
      set({ hovered: { id: mapFilterPatchId(patch), patch, previewOn } }),
    leave: (id) => set((state) => (state.hovered?.id === id ? { hovered: null } : state)),
    toggled: () => set({ hovered: null }),
  },
}))

/** The patch the map previews: that of an inspector value only when `inspectorPreviewsOnHover`. */
export const useMapFilterPreviewPatch = (inspectorPreviewsOnHover: boolean) =>
  useMapFilterPreviewStore(({ hovered }) =>
    hovered?.previewOn === 'hover' || inspectorPreviewsOnHover ? hovered?.patch : undefined,
  )

export const useMapFilterPreviewActions = () => useMapFilterPreviewStore((state) => state.actions)
