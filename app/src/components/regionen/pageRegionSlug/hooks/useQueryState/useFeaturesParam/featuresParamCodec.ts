import bbox from '@turf/bbox'
import adler32 from 'adler-32'
import type { Geometry } from 'geojson'
import invariant from 'tiny-invariant'
import { z } from 'zod'
import type { UrlFeature } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/types'
import { numericSourceIds } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/url'
import {
  latitude,
  longitude,
} from '@/components/regionen/pageRegionSlug/hooks/useQueryState/utils/zodHelper'

const stringSourceIds = Object.fromEntries(Object.entries(numericSourceIds).map(([k, v]) => [v, k]))

/** uint32 Adler-32 of a static dataset source key; the `f` param stores it as the source number. */
export function adlerChecksum(s: string) {
  const arr = new Uint32Array([adler32.str(s)])
  const value = arr[0]
  invariant(
    value !== undefined,
    `adlerChecksum: unexpected empty result for input length ${s.length}`,
  )
  return value
}

/** `f` coordinates: the point itself, else the bbox; 6 decimals. */
export const urlFeatureCoordinates = (geometry: Geometry) =>
  (geometry.type === 'Point' ? geometry.coordinates : bbox(geometry)).map((v) =>
    Number(v.toFixed(6)),
  ) as UrlFeature['coordinates']

export const serializeFeaturesParam = (urlFeatures: UrlFeature[]) => {
  return urlFeatures
    .map((f) => {
      const { id, sourceId, coordinates } = f
      const numericSourceId =
        typeof sourceId === 'number'
          ? sourceId
          : stringSourceIds[sourceId] || adlerChecksum(sourceId)
      return [numericSourceId, id, ...coordinates].join('|')
    })
    .join(',')
}

// Readable feature ids (`promoteId`) such as "0123" or "1.10" stay strings; only round-trip numbers become numbers.
const FeatureId = z.string().transform((s) => (String(Number(s)) === s ? Number(s) : s))
const Ids = [z.coerce.number(), FeatureId] as const
const Point = [longitude, latitude] as const
const QuerySchema = z.union([z.tuple([...Ids, ...Point]), z.tuple([...Ids, ...Point, ...Point])])

// Registry number -> source id. Any other number is the Adler-32 of a static dataset source key;
// checksums are not reversible, so it stays a number (see `urlFeatureMatchesSource`).
const numericSourceIdToSourceId = (numericSourceId: number) =>
  numericSourceIds[numericSourceId] ?? numericSourceId

export const parseFeaturesParam = (query: string) => {
  return query
    .split(',')
    .map((s) => {
      const parsed = QuerySchema.safeParse(s.split('|'))
      if (!parsed.success) return null
      const [numericSourceId, id, ...coordinates] = parsed.data
      const sourceId = numericSourceIdToSourceId(numericSourceId)
      return {
        id,
        sourceId,
        coordinates: coordinates,
      }
    })
    .filter((p) => p !== null) as UrlFeature[]
}
