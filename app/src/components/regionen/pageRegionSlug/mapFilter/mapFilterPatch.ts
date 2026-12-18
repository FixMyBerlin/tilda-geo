import type {
  PropertyFilterCondition,
  PropertyFilterRange,
} from '../modes/propertyFilter/propertyFilterCondition'
import type { MapFilterParam } from './mapFilterParam'

/**
 * Conditions on some tags of some datasets, in the shape of `MapFilterParam['by']`: what a legend
 * entry or an inspector value stands for. Hovering it previews the patch, a click toggles it.
 */
export type MapFilterPatch = Record<string, Record<string, PatchCondition>>

/** No text: an entry stands for values or for a range. */
type PatchCondition = string[] | PropertyFilterRange

export const mapFilterPatchId = (patch: MapFilterPatch) => JSON.stringify(patch)

const isSetIn = (current: PropertyFilterCondition | undefined, condition: PatchCondition) => {
  if (Array.isArray(condition)) {
    return Array.isArray(current) && condition.every((value) => current.includes(value))
  }
  if (current === undefined || Array.isArray(current) || 'q' in current) return false
  return current.min === condition.min && current.max === condition.max
}

const entries = (patch: MapFilterPatch) =>
  Object.entries(patch).flatMap(([datasetId, conditions]) =>
    Object.entries(conditions).map(([key, condition]) => ({ datasetId, key, condition })),
  )

/** Whether the map filter holds every condition of the patch. */
export const isMapFilterPatchSet = (param: MapFilterParam, patch: MapFilterPatch) =>
  entries(patch).every(({ datasetId, key, condition }) =>
    isSetIn(param.by?.[datasetId]?.[key], condition),
  )

const toggled = (
  current: PropertyFilterCondition | undefined,
  condition: PatchCondition,
  set: boolean,
) => {
  if (!Array.isArray(condition)) return set ? undefined : condition
  const values = Array.isArray(current) ? current : []
  const next = set
    ? values.filter((value) => !condition.includes(value))
    : [...new Set([...values, ...condition])]
  return next.length > 0 ? next : undefined
}

/**
 * Takes the patch out when it is set, else adds it: values join the values of their tag (OR), a
 * range replaces the condition of its tag.
 */
export const toggleMapFilterPatch = (param: MapFilterParam, patch: MapFilterPatch) => {
  const set = isMapFilterPatchSet(param, patch)
  const by = { ...param.by }
  for (const { datasetId, key, condition } of entries(patch)) {
    const { [key]: current, ...rest } = by[datasetId] ?? {}
    const next = toggled(current, condition, set)
    by[datasetId] = next ? { ...rest, [key]: next } : rest
  }
  return { by }
}
