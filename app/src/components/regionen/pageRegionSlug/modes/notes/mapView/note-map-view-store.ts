import { create } from 'zustand'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'
import type { RegionSearch } from '@/shared/regionen/regionSearchSchemas'

/** The URL params that make up a map view. */
export type MapViewSearch = Pick<RegionSearch, 'config' | 'data' | 'bg' | 'filter'>

type Takeover = {
  /** The params only fit the region they were set in. */
  regionSlug: string
  /** The view the viewer had before taking over parts of a note's view. */
  previous: MapViewSearch
  /** The view the last takeover led to. If the URL differs, the viewer changed the map since. */
  applied: MapViewSearch
}

type Store = {
  takeover: Takeover | undefined
  actions: { setTakeover: (takeover: Takeover | undefined) => void }
}

// A store and not component state: the way back has to survive opening the next note.
const useNoteMapViewStore = create<Store>()((set) => ({
  takeover: undefined,
  actions: { setTakeover: (takeover) => set({ takeover }) },
}))

/** The last takeover in this region. */
export const useMapViewTakeover = () => {
  const regionSlug = useRegionSlug()
  const takeover = useNoteMapViewStore((state) => state.takeover)
  return takeover?.regionSlug === regionSlug ? takeover : undefined
}
export const useNoteMapViewActions = () => useNoteMapViewStore((state) => state.actions)
