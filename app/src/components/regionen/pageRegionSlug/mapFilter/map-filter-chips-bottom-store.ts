import { create } from 'zustand'

type MapFilterChipsBottomStore = {
  /** The chips that reported last: the row of the closed and of the open panel overlap while they fade. */
  element: HTMLElement | null
  /** How far down the chips reach in the map box, in px. */
  bottom: number | undefined
  actions: {
    report: (element: HTMLElement, bottom: number) => void
    unregister: (element: HTMLElement) => void
  }
}

const useMapFilterChipsBottomStore = create<MapFilterChipsBottomStore>()((set) => ({
  element: null,
  bottom: undefined,
  actions: {
    report: (element, bottom) => set({ element, bottom }),
    unregister: (element) =>
      set((state) => (state.element === element ? { element: null, bottom: undefined } : state)),
  },
}))

/** While there are chips, the drawing toolbars of a mode sit below them (`ModeMapToolbarRow`). */
export const useMapFilterChipsBottom = () => useMapFilterChipsBottomStore((state) => state.bottom)

export const useMapFilterChipsBottomActions = () =>
  useMapFilterChipsBottomStore((state) => state.actions)
