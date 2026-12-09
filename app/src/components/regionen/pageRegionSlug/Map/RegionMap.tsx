import {
  streetImageryInteractiveLayerIds,
  useArmedLocationOpenerId,
} from '@osm-editor-kit/street-imagery-react'
import { differenceBy, uniqBy } from 'es-toolkit/compat'
import 'maplibre-gl/dist/maplibre-gl.css'
import type {
  MapLibreEvent,
  MapSourceDataEvent,
  MapStyleDataEvent,
  MapStyleImageMissingEvent,
} from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import type {
  MapGeoJSONFeature,
  MapLayerMouseEvent,
  ViewStateChangeEvent,
} from 'react-map-gl/maplibre'
import { AttributionControl, Map as MapGl, useMap } from 'react-map-gl/maplibre'
import {
  useSpaceFinderCandidateSelectActive,
  useSpaceFinderCandidatesActions,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-candidates-store'
import { useSpaceFinderDrawingActive } from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-draw-store'
import {
  useMapActions,
  useMapInspectorFeatures,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useBg3dParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBg3dParam'
import { useFeaturesParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/useFeaturesParam'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { type MapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/utils/mapParam'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import {
  interactivityConfiguration,
  type InteracitvityConfiguartion,
} from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/generalization/interacitvityConfiguartion'
import { useMeasureDraw } from '@/components/regionen/pageRegionSlug/modes/measure/drawing/useMeasureDraw'
import { MeasureMap } from '@/components/regionen/pageRegionSlug/modes/measure/MeasureMap'
import { createInspectorFeatureKey } from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/createInspectorFeatureKey'
import { isDev, isProd } from '@/components/shared/utils/isEnv'
import {
  exposeMainMapForDebugging,
  firePlaywrightMapLoadedEvent,
} from '@/components/shared/utils/playwright'
import { mapStyleUrl } from '@/server/api/map-style/mapStyleUrl.const'
import { SIMPLIFY_MIN_ZOOM } from '@/server/instrumentation/generalization.const'
import { getSpaceFinderHexagonGeomFn } from '@/server/space-finder/space-finder.functions'
import { CalculatorMap } from '../modes/calculator/CalculatorMap'
import { useCalculatorDraw } from '../modes/calculator/drawing/useCalculatorDraw'
import { useModeListActions } from '../modes/mode-list-store'
import { ModeListHoverEdgeMarker } from '../modes/ModeListHoverEdgeMarker'
import { listItemIdFromMapFeatures } from '../modes/modeListItemId'
import { NotesNewRelatedGeometry } from '../modes/notes/new/NotesNewRelatedGeometry'
import { useNotesComposeActive } from '../modes/notes/useNotesComposeActive'
import { ReviewMapDrawing } from '../modes/reviewLists/drawing/ReviewMapDrawing'
import { useReviewDraw } from '../modes/reviewLists/drawing/useReviewDraw'
import { useReviewDrawActive } from '../modes/reviewLists/useReviewDrawActive'
import { SpaceFinderMapDrawing } from '../modes/spaceFinder/drawing/SpaceFinderMapDrawing'
import { useSpaceFinderDraw } from '../modes/spaceFinder/drawing/useSpaceFinderDraw'
import {
  isActiveHexagonGrid,
  isCoarseHexagon,
} from '../modes/spaceFinder/spaceFinderHexagonResolution'
import { useSpaceFinderSelection } from '../modes/spaceFinder/useSpaceFinderSelection'
import { useCurrentMode } from '../modes/useCurrentMode'
import { useRegion } from '../regionUtils/useRegion'
import {
  clickedStreetImageryPhoto,
  isStreetImageryFeature,
} from '../streetImagery/streetImageryClick'
import { useStreetImageryParam } from '../streetImagery/useStreetImageryParam'
import { Map3dTouchRotation } from './Map3dTouchRotation'
import { SearchResultLayers } from './Search/SearchResultLayers'
import { AllLayers } from './SourcesAndLayers/AllLayers'
import { AllSources } from './SourcesAndLayers/AllSources'
import { MAPTERHORN_DEM_SOURCE_ID } from './SourcesAndLayers/mapterhornDem'
import { SourcesLayersReviewEntries } from './SourcesAndLayers/SourcesLayersReviewEntries'
import {
  spaceFinderHexagonsSourceLayer,
  SourcesLayersSpaceFinder,
} from './SourcesAndLayers/SourcesLayersSpaceFinder'
import { TerrainProfileHoverMarkerLayer } from './SourcesAndLayers/TerrainProfileHoverMarkerLayer'
import { UpdateFeatureState } from './UpdateFeatureState'
import { MASK_INTERACTIVE_LAYER_IDS } from './utils/maskLayerUtils'
import { partitionClickedFeatures } from './utils/partitionClickedFeatures'
import { safeSetFeatureState } from './utils/safeSetFeatureState'
import { useInteractiveLayers } from './utils/useInteractiveLayers'

// On lower zoom level, our source data is stripped down to only styling data
// We do not show those features in our Inspector, which would show wrong data
// However, we do want to show an interaction (Tooltip) to inform our users,
// which is why the layers stay in `interactiveLayerIds`
const extractInteractiveFeatures = (
  mapParam: MapParam,
  features: MapGeoJSONFeature[] | undefined,
) => {
  if (!features) return []
  return features.filter(({ sourceLayer, properties }) => {
    // Flächenfinder: only the grid that is colored at this zoom counts (FINE_HEXAGON_ZOOM in
    // spaceFinderHexagonResolution.ts).
    if (sourceLayer === spaceFinderHexagonsSourceLayer) {
      return isActiveHexagonGrid(properties?.h3_id, mapParam.zoom)
    }
    const layer = String(sourceLayer) as keyof InteracitvityConfiguartion
    const config = interactivityConfiguration[layer]
    return config === undefined || mapParam.zoom >= config.minzoom
  })
}

// Stable reference so toggling draw mode doesn't churn the <Map> interactiveLayerIds prop.
const NO_INTERACTIVE_LAYERS: string[] = []

const MAX_BOUNDS_PADDING_KM = 60
const KM_PER_DEGREE_LATITUDE = 111.32

/** Grows a bbox by `km` on every side. Longitude uses the edge closer to the pole, where a degree is shortest. */
const padBbox = ([west, south, east, north]: [number, number, number, number], km: number) => {
  const latPadding = km / KM_PER_DEGREE_LATITUDE
  const polewardLat = Math.min(Math.max(Math.abs(south), Math.abs(north)), 89)
  const lngPadding = km / (KM_PER_DEGREE_LATITUDE * Math.cos((polewardLat * Math.PI) / 180))
  return [
    Math.max(west - lngPadding, -180),
    Math.max(south - latPadding, -90),
    Math.min(east + lngPadding, 180),
    Math.min(north + latPadding, 90),
  ] satisfies [number, number, number, number]
}

export const RegionMap = () => {
  const { mapParam, setMapParam } = useMapParam()
  const { is3dActive } = useBg3dParam()
  const { featuresParam, setFeaturesParam } = useFeaturesParam()
  const {
    replaceInspectorFeatures,
    markMapLoaded,
    startMapDataLoading,
    finishMapDataLoading,
    updateMapBounds,
  } = useMapActions()
  const region = useRegion()
  const [cursorStyle, setCursorStyle] = useState('grab')
  const { data: regionDatasets } = useRegionDatasetsQuery()
  const currentMode = useCurrentMode()
  const { notifyMapViewChanged, clearHoveredListItem, hoverMapItem, clearHoveredMapItem } =
    useModeListActions()

  const { mainMap } = useMap()

  const containMaskFeature = (features: MapLayerMouseEvent['features']) => {
    if (!features) return false
    return features.some((f) => MASK_INTERACTIVE_LAYER_IDS.includes(f.layer.id))
  }

  const inspectorFeatures = useMapInspectorFeatures()
  const calculatorDraw = useCalculatorDraw()
  const measureDraw = useMeasureDraw()
  const { draw: reviewDraw } = useReviewDraw()
  const notesComposeActive = useNotesComposeActive()
  const reviewDrawActive = useReviewDrawActive()
  const spaceFinderDraw = useSpaceFinderDraw()
  const spaceFinderDrawingActive = useSpaceFinderDrawingActive() && currentMode.isSpaceFinder
  const candidateSelectActive = useSpaceFinderCandidateSelectActive()
  const { toggleCandidate, setCandidateGeometry } = useSpaceFinderCandidatesActions()
  const { runId: spaceFinderRunId, candidateRunKey: spaceFinderRunKey } = useSpaceFinderSelection()
  const { providers: streetImageryProviders, setPhoto: setStreetImageryPhoto } =
    useStreetImageryParam()
  // "Öffnen in …" is armed: the next click opens that place (<LocationPickOnMap>), nothing else.
  const pickingLocation = useArmedLocationOpenerId() != null

  const handleClick = ({ features, ...event }: MapLayerMouseEvent) => {
    if (reviewDrawActive || spaceFinderDrawingActive) return
    if (pickingLocation) return
    if (containMaskFeature(features)) {
      return
    }

    // Flächenfinder selection tool (`SpaceFinderCandidatesSection`): while active, a click on a
    // result hexagon collects candidates instead of opening the inspector. A click on empty map
    // leaves the selection untouched. Coarse cells (the active grid below FINE_HEXAGON_ZOOM)
    // only summarize the best of many areas and don't work as candidates — the panel asks the user
    // to zoom in.
    if (currentMode.isSpaceFinder && candidateSelectActive) {
      const hexagon = features?.find(
        (f) =>
          f.sourceLayer === spaceFinderHexagonsSourceLayer &&
          isActiveHexagonGrid(f.properties?.h3_id, mapParam.zoom),
      )
      const h3Id = hexagon?.properties?.h3_id
      if (
        hexagon &&
        h3Id &&
        !isCoarseHexagon(h3Id) &&
        spaceFinderRunId != null &&
        spaceFinderRunKey != null
      ) {
        const runId = spaceFinderRunId
        const runKey = spaceFinderRunKey
        const candidateId = String(h3Id)
        const added = toggleCandidate(runKey, {
          h3Id: candidateId,
          geometry: hexagon.geometry,
          properties: { ...hexagon.properties },
        })
        // The tile geometry is clipped at tile borders; replace it with the full hexagon.
        if (added) {
          getSpaceFinderHexagonGeomFn({ data: { runId, h3Id: candidateId } })
            .then((geometry) => setCandidateGeometry(runKey, candidateId, geometry))
            .catch((error) => console.error('Candidate geometry not loaded', error))
        }
      }
      return
    }
    const photo = clickedStreetImageryPhoto(features)
    if (photo) {
      setStreetImageryPhoto(photo)
      return
    }
    if (!isProd) {
      // Our app relies on a unique `feature.id`. Without it, the uniqueness check below fails as do the hover/select feautres on the map.
      // Remember that the `feature.id` has to be an integer, otherwise Maplibre will silently remove it.
      // String ids need `promoteId`: static datasets with `featureIdKeys` in `meta.ts` use it, all others keep an integer hash.
      const featuresWithoutId = features?.filter((f) => f.id === undefined)
      if (featuresWithoutId?.length) {
        console.warn(
          'WARNING, there are features without a `feature.id` which will break the app:',
          featuresWithoutId,
        )
      }
    }

    const interactiveFeatures = extractInteractiveFeatures(mapParam, features)
    const uniqueFeatures = uniqBy(interactiveFeatures, (f) => createInspectorFeatureKey(f))

    const { nextInspectorFeatures, nextUrlFeatures } = partitionClickedFeatures({
      clickedFeatures: uniqueFeatures,
      currentMode: currentMode.mode,
      previousUrlFeatures: featuresParam,
      previousInspectorFeatures: inspectorFeatures,
      regionDatasets: regionDatasets ?? [],
      // Allow multi select with Control (Windows) / Command (Mac) — inspector domain only
      multiselect: event.originalEvent.ctrlKey || event.originalEvent.metaKey,
    })
    replaceInspectorFeatures({
      features: nextInspectorFeatures,
      clickLngLat: [event.lngLat.lng, event.lngLat.lat],
    })
    setFeaturesParam(nextUrlFeatures.length > 0 ? nextUrlFeatures : null)
    clearHoveredListItem()
  }

  const updateCursor = (features: MapGeoJSONFeature[] | undefined) => {
    if (!features?.length) {
      setCursorStyle('grab')
      return
    }
    if (containMaskFeature(features)) {
      setCursorStyle('not-allowed')
      return
    }
    setCursorStyle(features.length ? 'pointer' : 'not-allowed')
  }

  const hoveredFeatures = useRef<MapGeoJSONFeature[]>([])
  const key = ({ id, layer }: MapGeoJSONFeature) => `${id}>${layer.id}`
  const sourceExists = (feature: MapGeoJSONFeature) => {
    const sourceId = feature.source?.toString()
    if (!sourceId) return false
    return mainMap?.getMap().getSource(sourceId) != null
  }
  const updateHover = (features: MapGeoJSONFeature[] | undefined) => {
    if (containMaskFeature(features)) features = []
    const previous = hoveredFeatures.current.filter(sourceExists)
    const current = (features || []).filter(sourceExists)
    differenceBy(previous, current, key).forEach((f) => {
      if (!mainMap) return
      safeSetFeatureState(mainMap, f, { hover: false })
    })
    differenceBy(current, previous, key).forEach((f) => {
      if (!mainMap) return
      safeSetFeatureState(mainMap, f, { hover: true })
    })
    hoveredFeatures.current = current
  }

  const updateMapListHover = (features: MapGeoJSONFeature[] | undefined) => {
    const listId = containMaskFeature(features) ? null : listItemIdFromMapFeatures(features)
    if (listId) hoverMapItem(listId)
    else clearHoveredMapItem()
  }

  // Empty unless a drawing surface is active; then pointer gestures on the map belong to it.
  const {
    cursor: drawCursor,
    onMouseMove: drawOnMouseMove,
    ...drawMapProps
  } = {
    ...calculatorDraw.mapProps,
    ...measureDraw.mapProps,
    ...reviewDraw.mapProps,
    ...spaceFinderDraw.mapProps,
  }

  const handleMouseMove = (event: MapLayerMouseEvent) => {
    drawOnMouseMove?.(event)
    let { features } = event
    features = extractInteractiveFeatures(mapParam, features)
    // Candidate selection ignores clicks on coarse cells (see `handleClick`), so they get no
    // pointer and no hover highlight either.
    if (currentMode.isSpaceFinder && candidateSelectActive) {
      features = features.filter(
        (f) =>
          f.sourceLayer !== spaceFinderHexagonsSourceLayer || !isCoarseHexagon(f.properties?.h3_id),
      )
    }
    updateCursor(features)
    const tildaFeatures = features.filter((feature) => !isStreetImageryFeature(feature))
    updateHover(tildaFeatures)
    updateMapListHover(tildaFeatures)
  }

  const handleMouseLeave = (_e: MapLayerMouseEvent) => {
    updateCursor([])
    updateHover([])
    updateMapListHover([])
  }

  const handleData = (event: MapStyleDataEvent | MapSourceDataEvent) => {
    // GeoJSON that is passed in as data is not fetched, so there is nothing to wait for. The
    // drawing layers set theirs on every pointer move, which would keep the indicator spinning.
    if (
      event.dataType === 'source' &&
      event.source.type === 'geojson' &&
      typeof event.source.data !== 'string'
    ) {
      return
    }
    startMapDataLoading()
  }

  const handleLoad = (event: MapLibreEvent) => {
    // Only when `loaded` all `Map` feature are actually usable (https://github.com/visgl/react-map-gl/issues/2123)
    // Rotate/pitch handlers: Map3dTouchRotation (runs once mapLoaded is set).
    markMapLoaded()
    updateMapBounds(event.target.getBounds())

    exposeMainMapForDebugging(event.target)
    firePlaywrightMapLoadedEvent()
  }

  useEffect(
    function subscribeToMissingStyleImages() {
      if (!mainMap || !isDev) return

      const handleStyleImageMissing = (event: MapStyleImageMissingEvent) => {
        const imageId = event.id
        if (imageId === 'null') return // Conditional images with fallback "none" can emit "null"

        console.warn('Missing image', imageId)
      }

      mainMap.on('styleimagemissing', handleStyleImageMissing)

      return function unsubscribeFromMissingStyleImages() {
        mainMap.off('styleimagemissing', handleStyleImageMissing)
      }
    },
    [mainMap],
  )

  const handleMoveEnd = (event: ViewStateChangeEvent) => {
    // Note: <SourcesAndLayersOsmNotes> simulates a moveEnd by watching the lat/lng url params
    const { latitude, longitude, zoom, bearing, pitch } = event.viewState
    const nextMapParam: MapParam = { zoom, lat: latitude, lng: longitude }
    if (is3dActive) {
      nextMapParam.bearing = bearing
      nextMapParam.pitch = pitch
    }
    // When 3D is off, omit bearing/pitch from the URL. Do not jumpTo here — that
    // cancels SelectBackground's resetNorthPitch animation when disabling 3D.
    void setMapParam(nextMapParam, { history: 'replace' })
    updateMapBounds(mainMap?.getBounds() || null)
  }

  // In the Summieren and Messen modes, while notes compose or review drawing is active, or while the
  // Flächenfinder study area is drawn, no layers are interactive:
  // clicking/hovering the data does nothing and the inspector can't open
  // (queryRenderedFeatures returns none). This replaces a special-case guard in the click
  // handler with the map's own interactivity mechanism.
  const computedInteractiveLayerIds = useInteractiveLayers()
  const interactiveLayerIds =
    currentMode.isCalculator ||
    currentMode.isMeasure ||
    notesComposeActive ||
    reviewDrawActive ||
    spaceFinderDrawingActive
      ? NO_INTERACTIVE_LAYERS
      : [
          ...computedInteractiveLayerIds,
          ...streetImageryInteractiveLayerIds(streetImageryProviders),
        ]

  if (!mapParam) {
    return null
  }

  // No `padding` prop here: it would be re-applied on every render and undo the camera padding
  // that the mobile mode dock sets on the map (`modeMapCameraPadding.ts`).
  type MapMaxBoundsProps = { maxBounds: [number, number, number, number] }
  let mapMaxBoundsSettings: MapMaxBoundsProps | Record<string, never> = {}
  if (region?.bbox) {
    mapMaxBoundsSettings = { maxBounds: padBbox(region.bbox, MAX_BOUNDS_PADDING_KM) }
  }

  return (
    <MapGl
      // The router keeps this component when only the region changes, but `initialViewState` is read once.
      key={region.slug}
      id="mainMap"
      initialViewState={{
        longitude: mapParam.lng,
        latitude: mapParam.lat,
        zoom: mapParam.zoom,
        bearing: is3dActive ? (mapParam.bearing ?? 0) : 0,
        pitch: is3dActive ? (mapParam.pitch ?? 0) : 0,
      }}
      // We prevent users from zooming out too far which puts too much load on our vector tiles db
      {...mapMaxBoundsSettings}
      // hash // we cannot use the hash prop because it interfiers with our URL based states; we recreate the same behavior manually
      style={{ width: '100%', height: '100%' }}
      mapStyle={mapStyleUrl(region.backgroundStyle)}
      interactiveLayerIds={interactiveLayerIds}
      // onMouseMove={}
      // onLoad={handleInspect}
      cursor={pickingLocation ? 'crosshair' : (drawCursor ?? cursorStyle)}
      onMove={notifyMapViewChanged}
      onResize={notifyMapViewChanged}
      onMoveEnd={handleMoveEnd}
      // onZoomEnd={} // zooming is always also moving
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onLoad={handleLoad}
      onData={handleData}
      onIdle={finishMapDataLoading}
      doubleClickZoom={true}
      {...drawMapProps}
      terrain={is3dActive ? { source: MAPTERHORN_DEM_SOURCE_ID, exaggeration: 1.5 } : undefined}
      minZoom={SIMPLIFY_MIN_ZOOM}
      // MapLibre splits tiles beyond the source maxzoom down to `maxZoom - zoomLevelsToOverscale`
      // and keeps only 16 px of geometry beyond each split tile's edge. A `line-offset` in meters
      // pushes lines further than that, and they get cut at the tile edge. Splitting down to z16
      // only (22 - 6) keeps offsets up to about 7 m whole; above z16 tiles are scaled instead.
      zoomLevelsToOverscale={6}
      attributionControl={false}
    >
      {/* Order: <AllLayers> defines the stacking of the data layers; <AllSources> holds their Sources. */}
      <UpdateFeatureState />
      <AllSources />
      <AllLayers />
      <SearchResultLayers />
      <NotesNewRelatedGeometry />
      {currentMode.isSpaceFinder && (
        <>
          <SourcesLayersSpaceFinder />
          <SpaceFinderMapDrawing />
        </>
      )}
      {/* Last in tree + moveLayer: stay above remounted highlights. Do not use this layer as beforeId. */}
      <TerrainProfileHoverMarkerLayer />
      <SourcesLayersReviewEntries />
      <ModeListHoverEdgeMarker />
      <AttributionControl compact={true} position="bottom-left" />
      <Map3dTouchRotation />
      {currentMode.isCalculator && <CalculatorMap />}
      {currentMode.isMeasure && <MeasureMap />}
      {currentMode.isReviewLists && <ReviewMapDrawing />}
      {/* <GeolocateControl /> */}
      {/* <ScaleControl /> */}
    </MapGl>
  )
}
