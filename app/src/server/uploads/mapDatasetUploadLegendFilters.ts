import { mapFilterMissingValue } from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterParam'
import type { StaticDatasetLegend } from '@/scripts/StaticDatasets/types'
import type { StaticDatasetMapFilter } from '@/server/uploads/mapDatasetUploadConfigs.schema'

type ConfigForLegendFilters = {
  title: string
  legends?: null | Pick<StaticDatasetLegend, 'id' | 'filter'>[]
}

/**
 * Problems with the `filter` of legend entries; empty when valid. The map filter drops a condition
 * it does not know, so without this check a click on such an entry would silently do nothing.
 */
export function legendFilterProblems(
  configs: ConfigForLegendFilters[],
  mapFilter: StaticDatasetMapFilter | undefined,
) {
  const keys = new Map(mapFilter?.keys.map((entry) => [entry.key, entry]))
  return configs.flatMap(({ title, legends }) =>
    (legends ?? []).flatMap(({ id, filter }) => {
      if (!filter) return []
      const name = `config "${title}", legend "${id}"`
      const { key, condition } = filter
      const entry = keys.get(key)
      if (!entry) return [`${name}: "${key}" is not a key of mapFilter`]
      if (entry.kind === 'number') {
        if (Array.isArray(condition)) return [`${name}: "${key}" is a number and needs a range`]
        const { min, max } = condition
        if (min === undefined && max === undefined) {
          return [`${name}: the range of "${key}" needs a min or max`]
        }
        return min !== undefined && max !== undefined && min > max
          ? [`${name}: the range of "${key}" has a min above its max`]
          : []
      }
      if (entry.kind !== 'enum' && entry.kind !== 'list') {
        return [`${name}: "${key}" is of kind "${entry.kind}", which a legend cannot filter by`]
      }
      if (!Array.isArray(condition)) return [`${name}: "${key}" needs a list of values, no range`]
      if (condition.length === 0) return [`${name}: "${key}" needs at least one value`]
      return condition
        .filter((value) => value !== mapFilterMissingValue && !entry.values.includes(value))
        .map((value) => `${name}: no feature has "${key}" = "${value}"`)
    }),
  )
}
