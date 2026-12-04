import turfBbox from '@turf/bbox'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { z } from 'zod'
import { currentUrlVersion } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/migrateUrl'
import { featureIdsEqual } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/featureIdsEqual'
import {
  serializeFeaturesParam,
  urlFeatureCoordinates,
} from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/featuresParamCodec'
import { serializeMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/utils/mapParam'
import { createSourceKeyStaticDatasets } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { FEATURE_ID_PROPERTY } from '@/scripts/StaticDatasets/updateStaticDatasets/addUniqueIds'
import { fetchS3Json } from '@/server/api/uploads/fetchS3Json.server'
import db from '@/server/db.server'
import { routerSearch } from '@/shared/routing/routerSearch'

export type MapDatasetFeatureLinkInput = {
  uploadSlug: string
  regionSlug?: string
  subId?: string
  featureId?: string
  properties?: Record<string, string | number | boolean>
}

/** As written by the static datasets upload: every feature has a hash `id`, with `featureIdKeys` also `_feature_id`. */
type UploadedFeature = Feature<Geometry, Record<string, unknown>> & { id: number }

// Our own upload wrote the file, so it is not validated again.
const UploadedGeojson = z.custom<FeatureCollection & { features: UploadedFeature[] }>()

/** The id the map selects; `stable` = the upload has `featureIdKeys`. */
const featureIdOf = (feature: UploadedFeature, stable: boolean) =>
  stable ? (feature.properties[FEATURE_ID_PROPERTY] as string) : feature.id

export function pickFeature(
  features: UploadedFeature[],
  stable: boolean,
  { featureId, properties = {} }: Pick<MapDatasetFeatureLinkInput, 'featureId' | 'properties'>,
) {
  const filters = Object.entries(properties)
  if (featureId === undefined && !filters.length) {
    throw new Error('Pass featureId or properties to pick the feature')
  }
  const [match, ...rest] = features.filter(
    (feature) =>
      (featureId === undefined || featureIdsEqual(featureIdOf(feature, stable), featureId)) &&
      // String(): `ri: 0` matches "0"
      filters.every(([key, value]) => String(feature.properties[key]) === String(value)),
  )
  if (!match) throw new Error('No feature matches featureId / properties')
  if (rest.length) {
    const ids = [match, ...rest].slice(0, 10).map((feature) => featureIdOf(feature, stable))
    throw new Error(
      `${rest.length + 1} features match, narrow the properties. First ids: ${ids.join(', ')}`,
    )
  }
  return match
}

/** Rough zoom that fits the bbox into a ~1000px wide map; points get a close zoom. */
const zoomForGeometry = (geometry: Geometry) => {
  const [minLng, minLat, maxLng, maxLat] = turfBbox(geometry)
  const span = Math.max(maxLng - minLng, (maxLat - minLat) * 1.6)
  if (span === 0) return 17
  return Math.min(17, Math.max(8, Math.log2((360 * 1000) / 256 / span) - 0.5))
}

export function buildFeatureLink({
  origin,
  regionSlug,
  uploadSlug,
  subId,
  feature,
  stable,
}: {
  origin: string
  regionSlug: string
  uploadSlug: string
  subId: string | null
  feature: UploadedFeature
  stable: boolean
}) {
  const [minLng, minLat, maxLng, maxLat] = turfBbox(feature.geometry)
  const search = routerSearch.stringify({
    map: serializeMapParam({
      zoom: zoomForGeometry(feature.geometry),
      lat: (minLat + maxLat) / 2,
      lng: (minLng + maxLng) / 2,
    }),
    data: [createSourceKeyStaticDatasets(uploadSlug, subId ?? undefined)],
    // The app writes the upload slug as `f` source (see `convertToUrlFeature`), without subId.
    f: serializeFeaturesParam([
      {
        id: featureIdOf(feature, stable),
        sourceId: uploadSlug,
        coordinates: urlFeatureCoordinates(feature.geometry),
      },
    ]),
    v: currentUrlVersion,
  })
  return `${origin}/regionen/${regionSlug}${search}`
}

/**
 * Deep link that opens the region map with the dataset visible and the feature selected in the inspector.
 * Reads the upload's GeoJSON from S3 to find the feature and its bbox.
 */
export async function getMapDatasetFeatureLink(input: MapDatasetFeatureLinkInput, origin: string) {
  const upload = await db.mapDatasetUpload.findUnique({
    where: { slug: input.uploadSlug },
    select: {
      geojsonUrl: true,
      promoteId: true,
      regions: { select: { slug: true }, orderBy: { slug: 'asc' } },
      layerConfigs: { select: { subId: true }, orderBy: [{ subId: 'asc' }, { id: 'asc' }] },
    },
  })
  if (!upload) throw new Error(`Map dataset upload not found: ${input.uploadSlug}`)
  if (!upload.geojsonUrl) throw new Error('This upload has no GeoJSON (external source)')

  const regionSlugs = upload.regions.map((region) => region.slug)
  const regionSlug = input.regionSlug ?? (regionSlugs.length === 1 ? regionSlugs[0] : undefined)
  if (!regionSlug || !regionSlugs.includes(regionSlug)) {
    throw new Error(`Pass a regionSlug the upload is linked to: ${regionSlugs.join(', ')}`)
  }

  // Without subId: the primary view
  const subId = input.subId ?? null
  const subIds = upload.layerConfigs.map((config) => config.subId)
  if (!subIds.includes(subId)) {
    throw new Error(`Pass a subId: ${subIds.map((s) => s ?? '(primary)').join(', ')}`)
  }

  const stable = upload.promoteId !== null
  const { features } = await fetchS3Json(upload.geojsonUrl, UploadedGeojson)
  const feature = pickFeature(features, stable, input)

  return {
    url: buildFeatureLink({
      origin,
      regionSlug,
      uploadSlug: input.uploadSlug,
      subId,
      feature,
      stable,
    }),
    featureId: featureIdOf(feature, stable),
    // Hash ids change with every upload; `featureIdKeys` in meta.ts makes them stable.
    stable,
  }
}
