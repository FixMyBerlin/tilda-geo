import { isNumericTopicDocFormat } from '@/data/topicDocs/inspector'
import { getTopicDocNumericFormatSuffix } from '@/data/topicDocs/schema'
import {
  formatPropertyFilterNumber,
  propertyFilterConditionSummary,
  propertyFilterMissingLabel,
} from '../modes/propertyFilter/propertyFilterCondition'
import type { MapFilterCondition } from './mapFilterConditions'
import type { MapFilterKey } from './mapFilterKeys'
import { mapFilterMissingValue, mapFilterOtherValue } from './mapFilterParam'

export const mapFilterOtherLabel = 'Andere'

/** A number of a tag with its unit, e.g. `2 m`. */
export const formatMapFilterNumber = (filterKey: Pick<MapFilterKey, 'format'>, value: number) => {
  const unit = isNumericTopicDocFormat(filterKey.format)
    ? getTopicDocNumericFormatSuffix(filterKey.format)
    : undefined
  const number = formatPropertyFilterNumber(value)
  return unit ? `${number} ${unit}` : number
}

const mapFilterValueLabel = (filterKey: Pick<MapFilterKey, 'values'>, value: string) => {
  if (value === mapFilterMissingValue) return propertyFilterMissingLabel
  if (value === mapFilterOtherValue) return mapFilterOtherLabel
  return filterKey.values.find((entry) => entry.value === value)?.label ?? value
}

/** The checked values of a values condition, "other" as `*`. */
export const mapFilterSelectedValues = (condition: MapFilterCondition | undefined) => {
  switch (condition?.kind) {
    case 'values':
      return [...condition.values, ...(condition.other ? [mapFilterOtherValue] : [])]
    case 'list':
    case 'ids':
      return condition.values
    case 'range':
    case 'text':
    case undefined:
      return []
  }
}

/** The text of a condition on a chip: `Asphalt, Pflaster`, `2 m – 5 m`, `enthält „haupt“`, `Alle`. */
export const mapFilterConditionSummary = (
  filterKey: MapFilterKey,
  condition: MapFilterCondition | undefined,
  /** Texts by value that win over the ones of the key (`useRouteRelationLabels`). */
  labels?: Map<string, string>,
) =>
  propertyFilterConditionSummary(
    condition?.kind === 'values' || condition?.kind === 'list' || condition?.kind === 'ids'
      ? mapFilterSelectedValues(condition)
      : condition?.kind === 'text'
        ? { q: condition.q }
        : condition && { min: condition.min, max: condition.max },
    {
      valueLabel: (value) => labels?.get(value) ?? mapFilterValueLabel(filterKey, value),
      formatNumber: (value) => formatMapFilterNumber(filterKey, value),
    },
  )

/** `3 ausgewählt` instead of the texts of several values, for a chip too narrow to list them. */
export const mapFilterCountSummary = (condition: MapFilterCondition | undefined) => {
  const count = mapFilterSelectedValues(condition).length
  return count > 1 ? `${count} ausgewählt` : undefined
}
