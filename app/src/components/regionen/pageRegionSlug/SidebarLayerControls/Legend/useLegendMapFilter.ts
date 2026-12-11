import type { FileMapDataSubcategoryStyleLegend } from '../../mapData/types'
import { useMapFilter } from '../../mapFilter/useMapFilter'
import { useMapFilterParam } from '../../mapFilter/useMapFilterParam'
import { useMapFilterValueCounts } from '../../mapFilter/useMapFilterValueCounts'
import type {
  PropertyFilterCondition,
  PropertyFilterRange,
} from '../../modes/propertyFilter/propertyFilterCondition'

type LegendFilter = NonNullable<FileMapDataSubcategoryStyleLegend['filter']>
type Counts = ReturnType<typeof useMapFilterValueCounts>

const isValues = (condition: PropertyFilterCondition | undefined): condition is string[] =>
  Array.isArray(condition)

const isRange = (
  condition: PropertyFilterCondition | undefined,
): condition is PropertyFilterRange =>
  condition !== undefined && !Array.isArray(condition) && !('q' in condition)

const isSet = (current: PropertyFilterCondition | undefined, { condition }: LegendFilter) => {
  if (isValues(condition)) {
    return isValues(current) && condition.every((value) => current.includes(value))
  }
  return (
    isRange(current) &&
    isRange(condition) &&
    current.min === condition.min &&
    current.max === condition.max
  )
}

/** A set entry is taken out of the condition; an unset one is added (values) or replaces it. */
const toggled = (current: PropertyFilterCondition | undefined, filter: LegendFilter) => {
  const { condition } = filter
  if (!isValues(condition)) return isSet(current, filter) ? undefined : condition
  const values = isValues(current) ? current : []
  const next = isSet(current, filter)
    ? values.filter((value) => !condition.includes(value))
    : [...new Set([...values, ...condition])]
  return next.length > 0 ? next : undefined
}

/** Whether the view holds no feature of the entry; `false` while that is unknown. */
const isOutOfView = (counts: Counts, { condition }: LegendFilter) => {
  if (counts?.status !== 'ok' || counts.truncated) return false
  const has = (value: string) => (counts.values[value] ?? 0) > 0
  if (isValues(condition)) return !condition.some(has)
  if (!isRange(condition)) return false
  const { min = -Infinity, max = Infinity } = condition
  return !Object.keys(counts.values).some((value) => {
    const number = Number(value)
    return value !== '' && number >= min && number <= max && has(value)
  })
}

/**
 * The legend entries as map filters: an entry is set when the map filter holds its condition, a
 * click toggles it, and an entry is out of view when the map filter counts none of its features in
 * the view (from zoom 11 on, see `useMapFilterValueCounts`).
 */
export const useLegendMapFilter = (legends: FileMapDataSubcategoryStyleLegend[]) => {
  const first = legends.find((legend) => legend.filter)?.filter
  const { mapFilter, updateMapFilterParam } = useMapFilterParam()
  const { datasets } = useMapFilter()
  const counts = useMapFilterValueCounts(
    datasets.find((dataset) => dataset.id === first?.table),
    first?.key ?? '',
  )
  const currentOf = (filter: LegendFilter) => mapFilter.by?.[filter.table]?.[filter.key]

  return {
    isSet: (filter: LegendFilter) => isSet(currentOf(filter), filter),
    isOutOfView: (filter: LegendFilter) => isOutOfView(counts, filter),
    toggle: (filter: LegendFilter) =>
      updateMapFilterParam((current) => {
        const { table, key } = filter
        const { [key]: currentCondition, ...rest } = current.by?.[table] ?? {}
        const next = toggled(currentCondition, filter)
        return { by: { ...current.by, [table]: next ? { ...rest, [key]: next } : rest } }
      }),
  }
}
