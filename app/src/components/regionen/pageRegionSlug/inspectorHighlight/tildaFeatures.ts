import type { ExpressionSpecification } from 'maplibre-gl'
import { splitSemicolonRespectingBrackets } from '../SidebarInspector/TagsTable/utils/splitSemicolonRespectingBrackets'
import { parseOsmTypeId } from '../SidebarInspector/Tools/osmUrls/extractOsmTypeIdByConfig'

/** One OSM element with the TILDA feature ids made from it, e.g. `way/1` and `way/1/cycleway/left`. */
export type TildaFeaturesOfOsmElement = {
  osmType: 'node' | 'way' | 'relation'
  osmId: number
  featureIds: string[]
}

/**
 * Splits a list of TILDA feature ids as the network matching writes it, e.g.
 * `way/1;way/2/cycleway/left;way/2/cycleway/left`, into the OSM elements in their first order.
 * Entries that are no OSM id are dropped; duplicate ids stay (see `tildaFeaturesFilter`).
 */
export const parseTildaFeatureIds = (value: unknown) => {
  if (typeof value !== 'string') return []

  const elements = new Map<string, TildaFeaturesOfOsmElement>()
  for (const featureId of splitSemicolonRespectingBrackets(value)) {
    const { osmType, osmId } = parseOsmTypeId(featureId)
    if (!osmType) continue
    const key = `${osmType}/${osmId}`
    const element = elements.get(key) ?? { osmType, osmId, featureIds: [] }
    element.featureIds.push(featureId)
    elements.set(key, element)
  }
  return Array.from(elements.values())
}

/**
 * Matches TILDA features by their `id` (the `promoteId` of the TILDA sources). `match` needs
 * unique, non-empty labels, so the ids are deduplicated and an empty list matches nothing.
 */
export const tildaFeaturesFilter = (featureIds: string[]): ExpressionSpecification | boolean => {
  const labels = Array.from(new Set(featureIds))
  if (labels.length === 0) return false
  return ['match', ['get', 'id'], labels, true, false]
}
