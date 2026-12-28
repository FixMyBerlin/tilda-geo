import type { Map as MapLibreMap } from 'maplibre-gl'
import type { GeoFeature } from './useGeocodingSearch'

export const flyToFeature = (
  map: Pick<MapLibreMap, 'fitBounds' | 'flyTo'> | undefined,
  { bbox, center, zoom }: GeoFeature,
) => {
  if (bbox) {
    map?.fitBounds(bbox, { padding: 60, maxZoom: zoom ?? 16 })
  } else if (center) {
    map?.flyTo({ center, zoom: 14 })
  }
}

/** The map stops a bit outside the region (`maxBounds`), so it cannot fly to every place. */
export const isReachable = (
  map: Pick<MapLibreMap, 'getMaxBounds'> | undefined,
  { bbox }: GeoFeature,
) => !bbox || (map?.getMaxBounds()?.intersects(bbox) ?? true)
