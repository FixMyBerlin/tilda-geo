import type { MapDataBackgroundSource } from '@/components/regionen/pageRegionSlug/mapData/types'
import type { StreetImageryParam } from '@/components/regionen/pageRegionSlug/streetImagery/streetImageryParam'
import { shortOsmType } from './shortLongOsmType'

type OsmTypeId = {
  osmType: 'way' | 'node' | 'relation' | null
  osmId: number | string | null
}

type BackgroundSource = Pick<
  MapDataBackgroundSource<string>,
  'eliId' | 'tilesUrl' | 'tilesUrlHasKey'
>

/** Our own keys in a tile URL stay in TILDA. Marked on the source; the pattern catches a missed mark. */
const tileUrlWithKey = /[?&](key|access_token|api_?key|token)=/i

/**
 * The background of the TILDA map in the editors' terms: its Editor Layer Index id, which iD and
 * MAID know, else its tile URL as a custom background (`custom:<template>`). iD reads `{z}/{x}/{y}`
 * templates only; MAID also WMS (`{bbox-epsg-3857}`).
 */
export const editorBackground = (
  source: BackgroundSource | undefined,
  editor: 'id' | 'maid',
): string | undefined => {
  if (!source) return undefined
  if (source.eliId) return source.eliId
  if (source.tilesUrlHasKey || tileUrlWithKey.test(source.tilesUrl)) return undefined
  if (editor === 'id' && source.tilesUrl.includes('{bbox')) return undefined
  return `custom:${source.tilesUrl}`
}

/**
 * The street imagery shown on the TILDA map, as iD's photo params (MAID takes the same names).
 * Dates and photo type only count while a provider is shown.
 */
export const editorPhotoParams = (photos: StreetImageryParam | undefined) => {
  const params: [string, string][] = []
  if (!photos) return params

  if (photos.providers.length > 0) {
    params.push(['photo_overlay', photos.providers.join(',')])
    // `{}` is all dates in TILDA; `_` says the same to the editor, so it does not use its own default.
    if (photos.date) {
      params.push(['photo_dates', `${photos.date.from ?? ''}_${photos.date.to ?? ''}`])
    }
    if (photos.photoType) {
      params.push(['photo_type', photos.photoType === 'pano' ? 'panoramic' : 'flat'])
    }
  }
  if (photos.photo) params.push(['photo', `${photos.photo.provider}/${photos.photo.id}`])

  return params
}

/** Encoded, but keeps `/ , : { }` readable, as MAID and iD write their own links. */
const readableParams = (params: [string, string][]) =>
  params
    .map(
      ([key, value]) =>
        `${key}=${encodeURIComponent(value).replace(/%2F|%2C|%3A|%7B|%7D/gi, decodeURIComponent)}`,
    )
    .join('&')

type MaidUrlProps = OsmTypeId & {
  /** Where the map opens: the place on the feature the user clicked. */
  lngLat: [number, number]
  zoom: number
  background?: string
  photoParams?: [string, string][]
}

/**
 * MAID for bicycle infrastructure, with the feature selected and the TILDA map's background and
 * street imagery. URL params: MAID `docs/architecture/08-url-state.md`.
 */
export const maidUrl = ({
  osmType,
  osmId,
  lngLat,
  zoom,
  background,
  photoParams = [],
}: MaidUrlProps) => {
  if (!osmType || !osmId) return undefined
  const [lng, lat] = lngLat

  const params: [string, string][] = [
    ['map', `${Math.round(zoom)}/${lat.toFixed(6)}/${lng.toFixed(6)}`],
    ['id', `${shortOsmType[osmType]}${osmId}`],
  ]
  if (background) params.push(['bg', background])
  params.push(...photoParams, ['hashtags', '#TILDA'])

  return `https://osm-editor-kit.github.io/maid/maid-bicycle/?${readableParams(params)}`
}

type OsmEditIdUrlProps = OsmTypeId & {
  comment?: string
  hashtags?: string
  source?: string
  background?: string
  photoParams?: [string, string][]
}

/** iD on openstreetmap.org, which hands the hash params on to iD. */
export const osmEditIdUrl = ({
  osmType,
  osmId,
  comment,
  hashtags,
  source,
  background,
  photoParams = [],
}: OsmEditIdUrlProps) => {
  if (!osmType || !osmId) return undefined
  const url = new URL('https://www.openstreetmap.org/edit')
  url.searchParams.append(osmType, String(osmId))

  const hashParams: [string, string][] = []
  if (comment) hashParams.push(['comment', comment])
  if (source) hashParams.push(['source', source])
  hashParams.push(['hashtags', hashtags || '#TILDA'])
  if (background) hashParams.push(['background', background])
  // openstreetmap.org hands only some hash params on to iD; `photo_type` is not one of them
  // (`passThroughKeys` in its app/assets/javascripts/edit/id.js.erb).
  hashParams.push(...photoParams.filter(([key]) => key !== 'photo_type'))

  return `${url.toString()}#${readableParams(hashParams)}`
}
