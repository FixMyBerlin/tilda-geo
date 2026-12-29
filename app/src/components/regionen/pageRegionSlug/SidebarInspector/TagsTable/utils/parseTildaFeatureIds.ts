import { parseOsmTypeId } from '../../Tools/osmUrls/extractOsmTypeIdByConfig'
import { splitSemicolonRespectingBrackets } from './splitSemicolonRespectingBrackets'

/** One OSM element with the TILDA feature ids made from it, e.g. `way/1` and `way/1/cycleway/left`. */
export type TildaFeaturesOfOsmElement = {
  osmType: 'node' | 'way' | 'relation'
  osmId: number
  featureIds: string[]
}

/**
 * Splits a list of TILDA feature ids as the network matching writes it, e.g.
 * `way/1;way/2/cycleway/left;way/2/cycleway/left`, into the OSM elements in their first order.
 * Entries that are no OSM id are dropped.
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
