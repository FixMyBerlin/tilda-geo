import { create } from 'zustand'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'

const addedKeyId = (regionSlug: string, datasetId: string, key: string) =>
  `${regionSlug}::${datasetId}::${key}`

type MapFilterAddedKeysStore = {
  /** Tags without a condition that keep their chip. */
  added: string[]
  /** The tag picked last, until its chip opened. */
  last: string | undefined
  actions: {
    add: (id: string, open: boolean) => void
    opened: () => void
    remove: (id: string) => void
    clear: () => void
  }
}

const useMapFilterAddedKeysStore = create<MapFilterAddedKeysStore>()((set) => ({
  added: [],
  last: undefined,
  actions: {
    add: (id, open) =>
      set((state) => ({
        added: state.added.includes(id) ? state.added : [...state.added, id],
        last: open ? id : state.last,
      })),
    opened: () => set({ last: undefined }),
    remove: (id) =>
      set((state) => ({
        added: state.added.filter((entry) => entry !== id),
        last: state.last === id ? undefined : state.last,
      })),
    clear: () => set({ added: [], last: undefined }),
  },
}))

export const useMapFilterAddedKeys = () => {
  const regionSlug = useRegionSlug()
  const added = useMapFilterAddedKeysStore((state) => state.added)
  const last = useMapFilterAddedKeysStore((state) => state.last)
  return {
    isAdded: (datasetId: string, key: string) =>
      added.includes(addedKeyId(regionSlug, datasetId, key)),
    isLast: (datasetId: string, key: string) => last === addedKeyId(regionSlug, datasetId, key),
  }
}

/** Bound to the region, so a tag added in one region shows no chip in another. */
export const useMapFilterAddedKeysActions = () => {
  const regionSlug = useRegionSlug()
  const actions = useMapFilterAddedKeysStore((state) => state.actions)
  return {
    /** A picked tag: its chip opens right away. */
    add: (datasetId: string, key: string) =>
      actions.add(addedKeyId(regionSlug, datasetId, key), true),
    /** Keeps the chip of a tag set back to "Alle". */
    keep: (datasetId: string, key: string) =>
      actions.add(addedKeyId(regionSlug, datasetId, key), false),
    opened: actions.opened,
    remove: (datasetId: string, key: string) =>
      actions.remove(addedKeyId(regionSlug, datasetId, key)),
    clear: actions.clear,
  }
}
