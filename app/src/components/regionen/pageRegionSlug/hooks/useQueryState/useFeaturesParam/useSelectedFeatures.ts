import type { MapGeoJSONFeature } from 'react-map-gl/maplibre'
import { useMap } from 'react-map-gl/maplibre'
import { isLayerHighlightId } from '@/components/regionen/pageRegionSlug/Map/utils/layerHighlight'
import { useInteractiveLayers } from '@/components/regionen/pageRegionSlug/Map/utils/useInteractiveLayers'
import { interactivityConfiguration } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/generalization/interacitvityConfiguartion'
import { parseSourceKeyStaticDatasets } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import {
  isSourceKeyTilda,
  parseSourceKeyTilda,
} from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsTilda'
import { isModeOwnedSource } from '../../../modes/modeScopedSelection'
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

/**
 * The features found so far, per map. The query only finds what is drawn at this moment: not while
 * the layers change (another filter or style), and not outside of the view. A selected feature
 * stays selected then, like after a click. Without the features of the modes: those change while
 * they are selected (e.g. the status of a note).
 *
 * Far out the tiles only hold the tags for the style, so what is found there does not replace a
 * feature with all its tags. A feature whose data is switched off is not selected anymore
 * (`shownData`).
 */
const foundFeaturesByMap = new WeakMap<object, Map<string, MapGeoJSONFeature>>()

const hasAllTags = ({ sourceLayer }: MapGeoJSONFeature, zoom: number) => {
  const table = Object.entries(interactivityConfiguration).find(([name]) => name === sourceLayer)
  return zoom >= (table?.[1].minzoom ?? 0)
}

/** The data a layer draws and a feature comes from: the source and its layer in the tiles. */
export const dataKeyOf = (source: string, sourceLayer: string | undefined) =>
  `${source}|${sourceLayer ?? ''}`

type FoundOrDrawnParams = {
  map: object
  zoom: number
  urlFeature: UrlFeature
  renderedFeatures: MapGeoJSONFeature[]
  /** The data that is switched on (`dataKeyOf`). */
  shownData: Set<string>
}

export const foundOrDrawn = ({
  map,
  zoom,
  urlFeature,
  renderedFeatures,
  shownData,
}: FoundOrDrawnParams) => {
  if (isModeOwnedSource(urlFeature.sourceId)) return findMapFeature(urlFeature, renderedFeatures)
  const foundFeatures = foundFeaturesByMap.get(map) ?? new Map<string, MapGeoJSONFeature>()
  foundFeaturesByMap.set(map, foundFeatures)
  const key = `${urlFeature.sourceId}|${urlFeature.id}`
  const lastFound = foundFeatures.get(key)
  const found =
    lastFound && shownData.has(dataKeyOf(lastFound.source, lastFound.sourceLayer))
      ? lastFound
      : undefined
  const drawn = findFeatureOfSource(urlFeature, renderedFeatures)
  if (!drawn) return found ?? findMapFeature(urlFeature, renderedFeatures)
  if (found && !hasAllTags(drawn, zoom)) return found
  foundFeatures.set(key, drawn)
  return drawn
}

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

  // Summieren keeps the layers of the categories and hides them.
  const shownData = new Set(
    layersToQuery.flatMap((layerId) => {
      const layer = mapInstance.getLayer(layerId)
      if (!layer || mapInstance.getLayoutProperty(layerId, 'visibility') === 'none') return []
      return [dataKeyOf(layer.source, layer.sourceLayer)]
    }),
  )

  return featuresParam.map((urlFeature) => ({
    urlFeature,
    mapFeature: foundOrDrawn({
      map: mapInstance,
      zoom: mapInstance.getZoom(),
      urlFeature,
      renderedFeatures,
      shownData,
    }),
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

const candidatesOf = (urlFeature: UrlFeature, renderedFeatures: MapGeoJSONFeature[]) =>
  renderedFeatures.filter(
    (f) => featureIdsEqual(f.id, urlFeature.id) && !isLayerHighlightId(f.layer.id),
  )

const findFeatureOfSource = (urlFeature: UrlFeature, renderedFeatures: MapGeoJSONFeature[]) =>
  candidatesOf(urlFeature, renderedFeatures).find((f) =>
    urlFeatureMatchesSource(f.source, urlFeature.sourceId),
  )

/**
 * The rendered feature for a URL feature, matched by source and id. When no rendered source matches
 * (e.g. a renamed dataset), an id match still counts if all features with that id come from one
 * data source; with several, we select nothing rather than guess.
 */
export const findMapFeature = (urlFeature: UrlFeature, renderedFeatures: MapGeoJSONFeature[]) => {
  const bySource = findFeatureOfSource(urlFeature, renderedFeatures)
  if (bySource) return bySource
  const candidates = candidatesOf(urlFeature, renderedFeatures)
  const dataSources = new Set(candidates.map((f) => dataSourceOf(f.source)))
  return dataSources.size === 1 ? candidates[0] : undefined
}
