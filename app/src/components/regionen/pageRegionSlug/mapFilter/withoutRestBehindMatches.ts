import type { MapGeoJSONFeature } from 'react-map-gl/maplibre'
import { isModeOwnedSource } from '../modes/modeScopedSelection'
import { isMapFilterRestLayer } from './mapFilterRestLayers'

const isArea = ({ geometry }: MapGeoJSONFeature) => geometry.type.endsWith('Polygon')

/**
 * The features under the mouse without what the map filter ruled out, when something in color is
 * there too. Only an area does not win over a grey line or point on it, otherwise that could not be
 * clicked anywhere in the area. Notes, review entries and QA areas do not count, their modes
 * select them apart from the data.
 */
export const withoutRestBehindMatches = (features: MapGeoJSONFeature[]) => {
  const isRest = (feature: MapGeoJSONFeature) => isMapFilterRestLayer(feature.layer.id)
  const inColor = features.filter(
    (feature) => !isRest(feature) && !isModeOwnedSource(feature.source),
  )
  if (inColor.length === 0) return features
  const onlyAreas = inColor.every(isArea)
  return features.filter((feature) => !isRest(feature) || (onlyAreas && !isArea(feature)))
}
