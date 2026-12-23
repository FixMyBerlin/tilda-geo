import { useMapFilterAddedKeys } from './map-filter-added-keys-store'
import { withSubKeys } from './mapFilterKeys'
import { useMapFilter } from './useMapFilter'

/** The chips (see README) and the tags that can still be added, per data set on the map. */
export const useMapFilterChips = () => {
  const { datasets, setCondition, clearAllConditions, paused } = useMapFilter()
  const { isAdded, isLast } = useMapFilterAddedKeys()

  const chips = datasets.flatMap((dataset) => {
    const conditions = new Map(dataset.conditions.map((condition) => [condition.key, condition]))
    return dataset.keys.flatMap((filterKey) => {
      const keys = withSubKeys(filterKey)
      const hasCondition = keys.some((entry) => conditions.has(entry.key))
      if (!hasCondition && !isAdded(dataset.id, filterKey.key)) return []
      return [
        {
          dataset,
          filterKey,
          conditions: new Map(
            keys.flatMap((entry) => {
              const condition = conditions.get(entry.key)
              return condition ? [[entry.key, condition] as const] : []
            }),
          ),
          openOnMount: isLast(dataset.id, filterKey.key),
        },
      ]
    })
  })

  const addable = datasets
    .filter((dataset) => dataset.active)
    .map((dataset) => ({
      dataset,
      chipCount: chips.filter((chip) => chip.dataset.id === dataset.id).length,
      keys: dataset.keys.filter(
        (filterKey) =>
          // The inspector sets these, nobody picks an id from a menu.
          filterKey.kind !== 'ids' &&
          !chips.some(
            (chip) => chip.dataset.id === dataset.id && chip.filterKey.key === filterKey.key,
          ),
      ),
    }))
    .filter(({ keys }) => keys.length > 0)

  return {
    chips,
    addable,
    hasDatasets: datasets.length > 0,
    setCondition,
    clearAllConditions,
    paused,
  }
}
