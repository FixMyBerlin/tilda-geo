import { queryOptions } from '@tanstack/react-query'
import { bboxPolygon } from '@turf/turf'
import { getOsmElementBboxFn } from '@/server/osm-elements/osm-elements.functions'
import { type DirectSearch, parseDirectSearch } from './parseDirectSearch'
import type { GeoFeature } from './useGeocodingSearch'

const osmTypeLabels = { node: 'OSM-Punkt', way: 'OSM-Weg', relation: 'OSM-Relation' }

const toFeature = (
  name: string,
  typeName: string,
  bbox: NonNullable<GeoFeature['bbox']>,
  zoom: number,
): GeoFeature => {
  const [minX, minY, maxX, maxY] = bbox
  const isPoint = minX === maxX && minY === maxY
  return {
    id: name,
    place_name: name,
    place_type_name: [typeName],
    bbox,
    zoom,
    geometry: isPoint ? { type: 'Point', coordinates: [minX, minY] } : bboxPolygon(bbox).geometry,
    isDirect: true,
  }
}

const findFeature = async (search: DirectSearch, signal: AbortSignal) => {
  switch (search.type) {
    case 'coordinates': {
      const { lat, lng, zoom } = search
      return toFeature(`${lat}/${lng}`, 'Koordinaten', [lng, lat, lng, lat], zoom)
    }
    case 'osm': {
      const { osmType, osmId } = search
      const bbox = await getOsmElementBboxFn({ data: { osmType, osmId }, signal })
      return bbox && toFeature(`${osmType}/${osmId}`, osmTypeLabels[osmType], bbox, 18)
    }
  }
}

/** `null` for a place name and for an OSM id that our data does not hold. */
export const directSearchQueryOptions = (input: string) => {
  const search = parseDirectSearch(input)
  return queryOptions({
    queryKey: ['directSearch', search] as const,
    queryFn: ({ signal }) => (search ? findFeature(search, signal) : null),
    // For the search, the place of an OSM element stays the same.
    staleTime: Number.POSITIVE_INFINITY,
  })
}
