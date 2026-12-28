import { parseMapParam } from '../../hooks/useQueryState/utils/mapParam'
import { longOsmType } from '../../SidebarInspector/Tools/osmUrls/shortLongOsmType'

const OSM_ID = /^(node|way|relation|n|w|r)\/?([1-9]\d{0,14})$/i
// Decimals are required, so house numbers and postal codes stay a place search.
const LAT_LNG = /^(-?\d{1,2}\.\d+)(?:\s*[/,;]\s*|\s+)(-?\d{1,3}\.\d+)$/

/** For `lat/lng` without a zoom: close enough to recognize a single object. */
const DEFAULT_COORDINATE_ZOOM = 17

/**
 * Recognizes search input that names an exact place instead of a place name:
 * `19/52.499094/13.464331`, `52.499094/13.464331`, `way/24021390`, `w24021390`.
 */
export const parseDirectSearch = (input: string) => {
  const text = input.trim()

  const osm = OSM_ID.exec(text)
  if (osm?.[1] && osm[2]) {
    const osmType = longOsmType[osm[1].toLowerCase() as keyof typeof longOsmType]
    return { type: 'osm' as const, osmType, osmId: Number(osm[2]) }
  }

  const latLng = LAT_LNG.exec(text)
  const mapParam = parseMapParam(
    latLng ? `${DEFAULT_COORDINATE_ZOOM}/${latLng[1]}/${latLng[2]}` : text,
  )
  if (!mapParam) return null
  const { zoom, lat, lng } = mapParam
  return { type: 'coordinates' as const, zoom, lat, lng }
}

export type DirectSearch = NonNullable<ReturnType<typeof parseDirectSearch>>
