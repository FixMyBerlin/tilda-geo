import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type ToolsGroup = 'osm' | 'edit' | 'imagery' | 'note'

/**
 * Which option of each inspector tool button the user picked last; the button then opens that
 * one. Remembered in this browser (localStorage), not in the URL.
 */
type ToolsChoiceStore = {
  choices: Partial<Record<ToolsGroup, string>>
  actions: {
    choose: (group: ToolsGroup, optionId: string) => void
  }
}

const useToolsChoiceStore = create<ToolsChoiceStore>()(
  persist(
    (set) => ({
      choices: {},
      actions: {
        choose: (group, optionId) =>
          set((state) =>
            state.choices[group] === optionId
              ? state
              : { choices: { ...state.choices, [group]: optionId } },
          ),
      },
    }),
    {
      name: 'tilda-inspector-tool-choices',
      storage: createJSONStorage(() => {
        if (typeof window === 'undefined') {
          return {
            getItem: () => null,
            setItem: () => undefined,
            removeItem: () => undefined,
          }
        }
        return localStorage
      }),
      partialize: (state) => ({ choices: state.choices }),
    },
  ),
)

export const useToolsChoice = (group: ToolsGroup) =>
  useToolsChoiceStore((state) => state.choices[group])

export const useToolsChoiceActions = () => useToolsChoiceStore((state) => state.actions)
