import type { FileMapDataSubcategoryStyleLegend } from '../../mapData/types'
import { useMapFilter } from '../../mapFilter/useMapFilter'
import { useMapFilterValueCounts } from '../../mapFilter/useMapFilterValueCounts'

type TableLegendFilter = NonNullable<FileMapDataSubcategoryStyleLegend['filter']>

/** `table` is the id of a map filter dataset: a table or a static dataset (`mapFilterStaticId`). */
export type LegendFilter = Omit<TableLegendFilter, 'table'> & { table: string }

export type LegendEntry = Omit<FileMapDataSubcategoryStyleLegend, 'filter'> & {
  filter?: LegendFilter
}

type Counts = ReturnType<typeof useMapFilterValueCounts>

/** Whether the view holds no feature of the entry; `false` while that is unknown. */
const isOutOfView = (counts: Counts, { condition }: LegendFilter) => {
  if (counts?.status !== 'ok' || counts.truncated) return false
  if (Array.isArray(condition)) return !condition.some((value) => value in counts.values)
  const { min = -Infinity, max = Infinity } = condition
  return !Object.keys(counts.values).some((value) => {
    const number = Number(value)
    return value !== '' && number >= min && number <= max
  })
}

/**
 * Whether a legend entry is out of view: the map filter counts none of its features in the view
 * (from zoom 11 on, see `useMapFilterValueCounts`). Unknown while the filter is paused: the counts
 * take its conditions, the map does not.
 */
export const useLegendMapFilter = (legends: LegendEntry[]) => {
  const first = legends.find((legend) => legend.filter)?.filter
  const { datasets, paused } = useMapFilter()
  const counts = useMapFilterValueCounts(
    datasets.find((dataset) => dataset.id === first?.table),
    first?.key ?? '',
  )
  return { isOutOfView: (filter: LegendFilter) => !paused && isOutOfView(counts, filter) }
}
