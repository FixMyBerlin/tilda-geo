import type { MapGeoJSONFeature } from 'react-map-gl/maplibre'
import { useMap } from 'react-map-gl/maplibre'
import { isLayerHighlightId } from '@/components/regionen/pageRegionSlug/Map/utils/layerHighlight'
import { useInteractiveLayers } from '@/components/regionen/pageRegionSlug/Map/utils/useInteractiveLayers'
import { parseSourceKeyStaticDatasets } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import {
  isSourceKeyTilda,
  parseSourceKeyTilda,
} from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsTilda'
import { useMapBounds, useMapLoaded } from '../../mapState/useMapState'
import type { UrlFeature } from '../types'
import { featureIdsEqual } from './featureIdsEqual'
import { adlerChecksum } from './featuresParamCodec'
import { useFeaturesParam } from './useFeaturesParam'

type Result = {
  urlFeature: UrlFeature
  mapFeature: MapGeoJSONFeature | undefined
}

const emptyArray: Result[] = []

export const useSelectedFeatures = (run: boolean) => {
  const { mainMap: map } = useMap()
  const mapLoaded = useMapLoaded()
  const mapBounds = useMapBounds()
  const { featuresParam } = useFeaturesParam()
  const interactiveLayers = useInteractiveLayers()

  if (!run || !map || !mapLoaded || !mapBounds || !featuresParam) {
    return emptyArray
  }

  // interactiveLayerIds can be ahead of the applied map style for one render tick,
  // so we only query layers that currently exist in the style.
  const mapInstance = map.getMap()
  const styleLayerIds = new Set(mapInstance.getLayersOrder())
  const layersToQuery = interactiveLayers.filter((layerId) => styleLayerIds.has(layerId))

  if (!layersToQuery.length) {
    return emptyArray
  }

  const renderedFeatures: MapGeoJSONFeature[] = map.queryRenderedFeatures({
    layers: layersToQuery,
  })

  return featuresParam.map((urlFeature) => ({
    urlFeature,
    mapFeature: findMapFeature(urlFeature, renderedFeatures),
  }))
}

// The data source behind a map source key: one TILDA source sits under several category keys.
const dataSourceOf = (source: string) =>
  isSourceKeyTilda(source)
    ? parseSourceKeyTilda(source).sourceId
    : parseSourceKeyStaticDatasets(source).sourceId

/**
 * Does a rendered feature's map source match the URL source?
 * - A string is a registry id (`url.ts`) or a static dataset upload slug.
 * - A number is the Adler-32 of a static dataset upload slug (the source key minus `--<subId>`).
 */
export const urlFeatureMatchesSource = (source: string, urlSourceId: string | number) => {
  if (typeof urlSourceId === 'string') {
    return source === urlSourceId || dataSourceOf(source) === urlSourceId
  }
  if (isSourceKeyTilda(source)) return false
  return adlerChecksum(parseSourceKeyStaticDatasets(source).sourceId) === urlSourceId
}

/**
 * The rendered feature for a URL feature, matched by source and id. When no rendered source matches
 * (e.g. a renamed dataset), an id match still counts if all features with that id come from one
 * data source; with several, we select nothing rather than guess.
 */
export const findMapFeature = (urlFeature: UrlFeature, renderedFeatures: MapGeoJSONFeature[]) => {
  const candidates = renderedFeatures.filter(
    (f) => featureIdsEqual(f.id, urlFeature.id) && !isLayerHighlightId(f.layer.id),
  )
  const bySource = candidates.find((f) => urlFeatureMatchesSource(f.source, urlFeature.sourceId))
  if (bySource) return bySource
  const dataSources = new Set(candidates.map((f) => dataSourceOf(f.source)))
  return dataSources.size === 1 ? candidates[0] : undefined
}
