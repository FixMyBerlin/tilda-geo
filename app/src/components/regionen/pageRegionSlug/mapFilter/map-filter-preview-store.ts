import { create } from 'zustand'
import { type MapFilterPatch, mapFilterPatchId } from './mapFilterPatch'

type MapFilterPreviewStore = {
  /** The patch the map shows while a legend entry or inspector value is hovered. */
  preview: { id: string; patch: MapFilterPatch } | null
  actions: {
    hovered: (patch: MapFilterPatch) => void
    /** Ends only the preview of this patch (`mapFilterPatchId`), so a late leave keeps another. */
    left: (id: string) => void
  }
}

const useMapFilterPreviewStore = create<MapFilterPreviewStore>()((set) => ({
  preview: null,
  actions: {
    hovered: (patch) => set({ preview: { id: mapFilterPatchId(patch), patch } }),
    left: (id) => set((state) => (state.preview?.id === id ? { preview: null } : state)),
  },
}))

export const useMapFilterPreview = () => useMapFilterPreviewStore((state) => state.preview?.patch)

export const useMapFilterPreviewActions = () => useMapFilterPreviewStore((state) => state.actions)
