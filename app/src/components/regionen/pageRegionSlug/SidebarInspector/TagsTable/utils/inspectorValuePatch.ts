import {
  mapFilterConditions,
  mapFilterKeyIndex,
  mapFilterMatches,
} from '../../../mapFilter/mapFilterConditions'
import type { MapFilterKey } from '../../../mapFilter/mapFilterKeys'
import type { MapFilterPatch } from '../../../mapFilter/mapFilterPatch'
import { propertyFilterText } from '../../../modes/propertyFilter/propertyFilterCondition'
import type { InspectorFeatureProperty } from '../../Inspector'

/** The dataset of the map filter an inspector table shows a feature of. */
export type InspectorFilterDataset = { id: string; keys: MapFilterKey[] }

/**
 * What a value of the table filters the map by: features of the same dataset with the same value.
 * Empty when the map filter cannot take the value: the tag is a number, free text or no filter tag,
 * the value is not a documented one, or the filter would rule out the feature itself (one item of a
 * value that is filtered as a whole).
 */
export const inspectorValuePatch = (
  dataset: InspectorFilterDataset | undefined,
  properties: InspectorFeatureProperty,
  tagKey: string,
  tagValue: unknown,
): MapFilterPatch => {
  const value = propertyFilterText(tagValue)
  if (!dataset || value === '') return {}
  const param = { [tagKey]: [value] }
  const conditions = mapFilterConditions(mapFilterKeyIndex(dataset.keys), param)
  if (conditions.length === 0 || !mapFilterMatches(conditions, properties)) return {}
  return { [dataset.id]: param }
}
