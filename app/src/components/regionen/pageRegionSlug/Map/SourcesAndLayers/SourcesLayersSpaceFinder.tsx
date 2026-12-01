import { feature, featureCollection } from '@turf/helpers'
import { Fragment } from 'react'
import { Layer, Source } from 'react-map-gl/maplibre'
import {
  useSpaceFinderCandidateSelectActive,
  useSpaceFinderCandidates,
  useSpaceFinderFocusedCandidateH3Id,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-candidates-store'
import {
  useSpaceFinderBoundaryHighlightFilled,
  useSpaceFinderBoundaryHighlightGeom,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-draw-store'
import { useSpaceFinderMinAreaDraft } from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-factor-draft-store'
import {
  useSpaceFinderCarriagewaysVisible,
  useSpaceFinderCensusVisible,
  useSpaceFinderUserObstaclesGeom,
  useSpaceFinderUserObstaclesVisible,
  useSpaceFinderVegetationAttribution,
  useSpaceFinderVegetationVisible,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/space-finder-layers-store'
import { useHoveredListItem } from '@/components/regionen/pageRegionSlug/modes/mode-list-store'
import { configPointRange } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/weightScale'
import { useSpaceFinderTopHexagons } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/search/useSpaceFinderTopHexagons'
import {
  FINE_HEXAGON_PREVIEW_ZOOM,
  FINE_HEXAGON_ZOOM,
} from '@/components/regionen/pageRegionSlug/modes/spaceFinder/spaceFinderHexagonResolution'
import { appliedMinAreaM2 } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/spaceFinderModeParam'
import { useSpaceFinderModeParam } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/useSpaceFinderModeParam'
import { useSpaceFinderSelection } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/useSpaceFinderSelection'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'
import { getAppBaseUrl } from '@/components/shared/utils/getAppBaseUrl'
import { spaceFinderTilesPath } from '@/server/space-finder/spaceFinderTilesPath'
import {
  SPACE_FINDER_SCORE_PROPERTY,
  type SpaceFinderScoreMode,
} from '@/shared/regionen/spaceFinderScoreMode.const'
import { getLayerHighlightId } from '../utils/layerHighlight'
import { LayerHighlight } from './LayerHighlight'

type HexagonGrid = 'coarse' | 'fine'

// One source per grid, each pinned to its H3 resolution with `res` (see
// spaceFinderHexagonResolution.ts). Around the switch both are drawn: one grid colored, the other
// only as fading outlines.
export const spaceFinderHexagonsSourceIds: Record<HexagonGrid, string> = {
  coarse: 'space-finder-hexagons-coarse-source',
  fine: 'space-finder-hexagons-fine-source',
}
export const spaceFinderHexagonsLayerIds: Record<HexagonGrid, string> = {
  coarse: 'space-finder-hexagons-coarse',
  fine: 'space-finder-hexagons-fine',
}
const hexagonGridResolution = { coarse: '11', fine: '13' } as const
/**
 * Two invisible anchor layers, mounted on the first render (with or without a `runId`) and
 * never removed or recreated afterwards. `SpaceFinderOverlayAnchors` sits at the same position
 * in both returns of `SourcesLayersSpaceFinder`, so React keeps it mounted when `runId`
 * changes.
 *
 * - The hexagon layers (fill/highlight/label) always attach directly below the
 *   `ceiling` via `beforeId`.
 * - The control layers (vegetation, carriageways, census, "Eigene Daten") attach below
 *   the `floor` via `beforeId`, which sits directly before the ceiling, so they always
 *   stay below the hexagons.
 *
 * Without the anchors a remount (e.g. toggling via ScoreModeSwitcher or the switches)
 * would add a layer without `beforeId` at the very top, above other layers already
 * visible.
 */
const spaceFinderOverlayFloorLayerId = 'space-finder-overlay-floor'
const spaceFinderOverlayCeilingLayerId = 'space-finder-overlay-ceiling'
/** MVT layer name of the `space_finder_hexagons` tile function (see registerSpaceFinderFunctions.server.ts). */
export const spaceFinderHexagonsSourceLayer = 'space_finder_hexagons'
/**
 * Separate point layer with the hexagon center, each hexagon contained in exactly one
 * tile (see registerSpaceFinderFunctions.server.ts). The fill layer
 * `spaceFinderHexagonsSourceLayer` buffers & clips polygons per tile, so the same hexagon
 * often appears in several tiles with shifted centroids — a label on it would be
 * duplicated and off-center. Hence a separate, unbuffered point layer just for the
 * label.
 */
const spaceFinderHexagonsLabelSourceLayer = 'space_finder_hexagons_label'
const spaceFinderHexagonsLabelLayerId = 'space-finder-hexagons-label'

// From zoom 18 on, the score of the active display mode (Kombination/Bedarf/
// Bebauung) is shown as a readable label in the hexagon. Below zoom 18 there is
// only the fill color, no label.
const HEXAGON_LABEL_MIN_ZOOM = 18

// Flächenfinder result layers (Flächenfinder).
//
// Renders the immutable result of one SpaceFinderRun from the authenticated app route
// `/api/regions/:slug/space-finder-tiles/:layer/{z}/{x}/{y}?run_id=N` (see spaceFinderTilesPath). Scores
// and census population are member-only, so the tiles do not come from Martin's public hosts. A
// finished run is immutable; the route answers with a private 7-day browser cache.
//
// When the active variant has no run yet (`runId` from `useSpaceFinderSelection`), this renders
// nothing — this component only mounts inside the Flächenfinder mode anyway (`RegionMap`).

// Score → color intensity ramp (0 = excluded/transparent … 100 = strongest color).
// Hexagons with value 0 get no fill, only the outline (fill-outline-color) still
// marks them. Between 0 and HEXAGON_FADE_IN_THRESHOLD the opacity fades in gradually
// (instead of switching hard at 0) – otherwise many values just above 0 produce a
// patchy pattern of abruptly alternating transparent and opaque neighbor hexagons.
// The hue depends on the active display mode — same colors as `spaceFinderGroupStyle`
// (Bedarf blue). Kombination is purple, the mix of Bedarf blue and Bebauung pink. Both ramps
// share the same lightness steps; Bebauung has its own diverging scale (`bebauungColor`).
// The vegetation layer uses a bluish emerald.
const HEXAGON_FADE_IN_THRESHOLD = 10
const HEXAGON_SCORE_RAMP: Record<
  Exclude<SpaceFinderScoreMode, 'bebauung'>,
  { fadeFrom: string; stops: string[] }
> = {
  kombination: {
    fadeFrom: 'rgba(243,232,253,0)',
    stops: ['#f3e8fd', '#b16bf0', '#9333ea', '#550f94'],
  },
  bedarf: {
    fadeFrom: 'rgba(232,238,253,0)',
    stops: ['#e8eefd', '#6a94f1', '#2563eb', '#0e3895'],
  },
}

// Bebauung is a ± points balance (0 = neutral), not 0–100: a diverging scale from the largest
// possible penalty (orange) over a visible gray at 0 to the largest possible bonus (Bebauung
// pink). The ends come from the run's weights (`modifierPointRange`). No value (excluded, or no
// Bebauung factor weighted) → no fill.
type PointRange = { plus: number; minus: number }
const bebauungColor = (property: string, { plus, minus }: PointRange) => [
  'case',
  ['has', property],
  [
    'interpolate',
    ['linear'],
    ['get', property],
    -Math.max(minus, 1),
    '#c2410c',
    0,
    '#d6d3d1',
    Math.max(plus, 1),
    '#921163',
  ],
  'rgba(0,0,0,0)',
]

const scoreColor = (property: string, mode: SpaceFinderScoreMode, bebauungRange: PointRange) => {
  if (mode === 'bebauung') return bebauungColor(property, bebauungRange)
  const { fadeFrom, stops } = HEXAGON_SCORE_RAMP[mode]
  return [
    'interpolate',
    ['linear'],
    ['coalesce', ['get', property], 0],
    0,
    fadeFrom,
    HEXAGON_FADE_IN_THRESHOLD,
    stops[0],
    40,
    stops[1],
    70,
    stops[2],
    100,
    stops[3],
  ]
}

// Original fixed layer opacity (before the transparency slider existed).
// 100% on the slider maps to exactly this value, not CSS opacity 1 —
// it scales the full range below, so "100%" looks like the old, unchanged layer.
const MAX_FILL_OPACITY = 0.7

// Dimmed : fully visible ratio from the original fixed values (0.1/0.7), now applied
// relative to the slider opacity (`space.opacity`, ScoreModeSwitcher) so dimming stays
// visible at every transparency setting.
const DIMMED_RATIO = 0.1 / 0.7

// Area cluster filter: only with the checkbox on (filterOn) and a target size set
// (minArea > 0), hexagons whose contiguous area (`cluster_area_m2`) is below the
// target size (or that belong to no cluster, i.e. NULL) are strongly dimmed instead
// of hidden – so the score coloring stays visible as context. Checkbox off → no
// filter, all hexagons colored with the configured opacity.
// »Beste Standorte« (`topIds`, see `useSpaceFinderTopHexagons`) dims the same way, everything
// except the ranked hexagons; its ranking already respects the target size, so it wins.
const clusterOpacity = (
  filterOn: boolean,
  minArea: number,
  maxOpacity: number,
  topIds: string[] | null,
) => {
  if (topIds) {
    return [
      'case',
      ['in', ['get', 'h3_id'], ['literal', topIds]],
      maxOpacity,
      maxOpacity * DIMMED_RATIO,
    ]
  }
  return filterOn && minArea > 0
    ? [
        'case',
        ['>=', ['coalesce', ['get', 'cluster_area_m2'], 0], minArea],
        maxOpacity,
        maxOpacity * DIMMED_RATIO,
      ]
    : maxOpacity
}

// Grid lines around the switch to the fine grid (FINE_HEXAGON_ZOOM) are their own line layers, so
// they can fade independently of the colors: zooming in, the fine lines fade in before the switch
// (on top of the coarse colors), the coarse lines fade out after it (on top of the fine colors,
// shorter, so they don't linger) — and back when zooming out.
const fineHexagonOutlineLayerId = 'space-finder-hexagons-fine-outline'
const coarseHexagonOutlineLayerId = 'space-finder-hexagons-coarse-outline'
const HEXAGON_OUTLINE_COLOR = 'rgba(0,0,0,0.15)'
const COARSE_GRID_MAX_ZOOM = FINE_HEXAGON_ZOOM + 0.5

// Tiles load at whole zooms, so the sources split at a whole zoom.
const HEXAGON_TILES_SPLIT_ZOOM = Math.floor(FINE_HEXAGON_PREVIEW_ZOOM)

const hexagonFillLayerProps = (
  grid: HexagonGrid,
  property: string,
  mode: SpaceFinderScoreMode,
  filterOn: boolean,
  minArea: number,
  opacityPct: number,
  topIds: string[] | null,
  bebauungRange: PointRange,
) => ({
  id: spaceFinderHexagonsLayerIds[grid],
  source: spaceFinderHexagonsSourceIds[grid],
  'source-layer': spaceFinderHexagonsSourceLayer,
  type: 'fill' as const,
  ...(grid === 'coarse' ? { maxzoom: FINE_HEXAGON_ZOOM } : { minzoom: FINE_HEXAGON_ZOOM }),
  paint: {
    'fill-color': scoreColor(property, mode, bebauungRange) as any,
    'fill-opacity': clusterOpacity(
      filterOn,
      minArea,
      (opacityPct / 100) * MAX_FILL_OPACITY,
      topIds,
    ) as any,
    // The coarse grid lines come from coarseHexagonOutlineLayerId.
    'fill-outline-color': grid === 'coarse' ? 'rgba(0,0,0,0)' : HEXAGON_OUTLINE_COLOR,
  },
})

// Bebauung labels carry their sign (+5 / −3); without a value they stay empty.
const signedLabel = (property: string) => [
  'case',
  ['!', ['has', property]],
  '',
  ['>', ['round', ['get', property]], 0],
  ['concat', '+', ['to-string', ['round', ['get', property]]]],
  ['<', ['round', ['get', property]], 0],
  ['concat', '−', ['to-string', ['abs', ['round', ['get', property]]]]],
  '0',
]

const hexagonLabelLayerProps = (property: string, mode: SpaceFinderScoreMode) => ({
  id: spaceFinderHexagonsLabelLayerId,
  source: spaceFinderHexagonsSourceIds.fine,
  'source-layer': spaceFinderHexagonsLabelSourceLayer,
  type: 'symbol' as const,
  minzoom: HEXAGON_LABEL_MIN_ZOOM,
  layout: {
    'text-field': (mode === 'bebauung'
      ? signedLabel(property)
      : ['to-string', ['round', ['coalesce', ['get', property], 0]]]) as any,
    'text-size': 14,
    'text-allow-overlap': true,
    'text-ignore-placement': true,
  },
  paint: {
    'text-color': '#1a1a1a',
    'text-halo-color': 'rgba(255,255,255,0.85)',
    'text-halo-width': 1.5,
  },
})

// Census population points (factor „Bewohnerbedarf"). Tiles come directly from
// `data.census_population_point`, limited to the study area's bounding box —
// nothing is stored per run in the space_finder schema (see the tile function
// `space_finder.space_finder_census`). A point usually sits on the building center and carries its
// population.
const spaceFinderCensusSourceId = 'space-finder-census-source'

const CENSUS_ATTRIBUTION =
  '<a href="https://www.zensus2022.de/" target="_blank" rel="noopener">Zensus 2022</a> (Destatis, auf Gebäude disaggregiert)'

// From zoom 17 on, write the population next to the point — below that, buildings
// are too close together for numbers to be readable.
const CENSUS_LABEL_MIN_ZOOM = 17

const censusCircleLayerProps = {
  id: 'space-finder-census-circle',
  source: spaceFinderCensusSourceId,
  'source-layer': 'space_finder_census',
  type: 'circle' as const,
  paint: {
    // Radius grows with zoom AND population, so an apartment building can be told
    // apart from a single-family house even without a label.
    'circle-radius': [
      'interpolate',
      ['linear'],
      ['zoom'],
      12,
      2,
      16,
      ['interpolate', ['linear'], ['coalesce', ['get', 'einwohner'], 0], 0, 3, 100, 8],
      19,
      ['interpolate', ['linear'], ['coalesce', ['get', 'einwohner'], 0], 0, 5, 100, 16],
    ] as any,
    'circle-color': [
      'interpolate',
      ['linear'],
      ['coalesce', ['get', 'einwohner'], 0],
      0,
      '#bfdbfe',
      25,
      '#60a5fa',
      100,
      '#1d4ed8',
    ] as any,
    'circle-opacity': 0.8,
    'circle-stroke-color': '#1e3a8a',
    'circle-stroke-width': 0.75,
  },
}

const censusLabelLayerProps = {
  id: 'space-finder-census-label',
  source: spaceFinderCensusSourceId,
  'source-layer': 'space_finder_census',
  type: 'symbol' as const,
  minzoom: CENSUS_LABEL_MIN_ZOOM,
  layout: {
    'text-field': ['to-string', ['round', ['coalesce', ['get', 'einwohner'], 0]]] as any,
    'text-size': 12,
    'text-offset': [0, -1.1] as [number, number],
    'text-allow-overlap': false,
  },
  paint: {
    'text-color': '#1e3a8a',
    'text-halo-color': 'rgba(255,255,255,0.85)',
    'text-halo-width': 1.5,
  },
}

// Vegetation as a light emerald fill, distinct from the blue/purple/pink hexagon ramps.
const VEGETATION_FILL_COLOR = '#6ee7b7'
const VEGETATION_LINE_COLOR = '#047857'

// See comment at spaceFinderOverlayCeilingLayerId.
const SpaceFinderOverlayAnchors = () => (
  <>
    <Layer id={spaceFinderOverlayFloorLayerId} type="background" layout={{ visibility: 'none' }} />
    <Layer
      id={spaceFinderOverlayCeilingLayerId}
      type="background"
      layout={{ visibility: 'none' }}
    />
  </>
)

const BoundaryHighlightLayer = () => {
  const geom = useSpaceFinderBoundaryHighlightGeom()
  const filled = useSpaceFinderBoundaryHighlightFilled()
  if (!geom) return null
  return (
    <Source
      id="space-finder-boundary-highlight"
      type="geojson"
      data={feature(geom as GeoJSON.Geometry)}
    >
      {filled && (
        <Layer
          id="space-finder-boundary-highlight-fill"
          type="fill"
          paint={{ 'fill-color': '#3b82f6', 'fill-opacity': 0.1 }}
        />
      )}
      <Layer
        id="space-finder-boundary-highlight-outline"
        type="line"
        paint={{ 'line-color': '#2563eb', 'line-width': 2, 'line-dasharray': [4, 2] }}
      />
    </Source>
  )
}

// Control layer for the uploaded „Eigene Daten" (all datasets from factorConfig.user_datasets).
// The geometry lives client-side in the store (set by `SpaceFinderBody`); points,
// lines and polygons get their own layers. Toggled via the panel switch
// (userObstaclesVisible) like vegetation/carriageways. Orange like the »Eigene Daten« group
// (`spaceFinderGroupStyle.eigendaten`) — purple would read as Kombination/Bebauung.
const UserObstaclesLayer = () => {
  const geom = useSpaceFinderUserObstaclesGeom()
  const visible = useSpaceFinderUserObstaclesVisible()
  if (!geom || !visible) return null
  return (
    <Source id="space-finder-user-obstacles" type="geojson" data={geom as any}>
      <Layer
        id="space-finder-user-obstacles-fill"
        beforeId={spaceFinderOverlayFloorLayerId}
        type="fill"
        filter={['==', ['geometry-type'], 'Polygon']}
        paint={{ 'fill-color': '#f97316', 'fill-opacity': 0.2 }}
      />
      <Layer
        id="space-finder-user-obstacles-line"
        beforeId={spaceFinderOverlayFloorLayerId}
        type="line"
        filter={['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]]}
        paint={{ 'line-color': '#c2410c', 'line-width': 2 }}
      />
      <Layer
        id="space-finder-user-obstacles-circle"
        beforeId={spaceFinderOverlayFloorLayerId}
        type="circle"
        filter={['==', ['geometry-type'], 'Point']}
        paint={{
          'circle-radius': 4,
          'circle-color': '#f97316',
          'circle-stroke-color': '#c2410c',
          'circle-stroke-width': 1,
        }}
      />
    </Source>
  )
}

// Yellow outline of the hexagons selected as candidates (selection tool, see
// `SpaceFinderCandidatesSection`). The geometries are already in the store on click,
// hence a separate GeoJSON source instead of a filter expression on the vector source.
// This keeps the marking visible even when a hexagon is not in the rendered tiles.
//
// All candidates are only visible while the selection tool is active (`selectActive`).
// Turning the toggle off or collapsing »Auswahl« sets `selectActive` to false and hides
// the marking without clearing the selection itself.
//
// The candidate clicked in the list (`focusedH3Id`) and the one hovered there also get
// a fill and a thicker outline, even when the tool is off.
const CANDIDATE_LIST_ITEM_ID_PREFIX = 'spaceFinder-candidate-'
export const spaceFinderCandidateListItemId = (h3Id: string) =>
  `${CANDIDATE_LIST_ITEM_ID_PREFIX}${h3Id}`

const CandidateHighlightLayer = ({ runKey }: { runKey: string | null }) => {
  const selectActive = useSpaceFinderCandidateSelectActive()
  const candidates = useSpaceFinderCandidates(runKey)
  const focusedH3Id = useSpaceFinderFocusedCandidateH3Id()
  const hoveredId = useHoveredListItem()?.id
  const hoveredH3Id = hoveredId?.startsWith(CANDIDATE_LIST_ITEM_ID_PREFIX)
    ? hoveredId.slice(CANDIDATE_LIST_ITEM_ID_PREFIX.length)
    : null

  const emphasized = candidates.filter((c) => c.h3Id === focusedH3Id || c.h3Id === hoveredH3Id)
  const outlined = selectActive ? candidates : emphasized
  if (!outlined.length) return null

  return (
    <>
      <Source
        id="space-finder-candidates"
        type="geojson"
        data={featureCollection(
          outlined.map((candidate) => feature(candidate.geometry, {}, { id: candidate.h3Id })),
        )}
      >
        <Layer
          id="space-finder-candidates-outline"
          type="line"
          paint={{ 'line-color': '#eab308', 'line-width': 2.5 }}
        />
      </Source>
      {emphasized.length > 0 && (
        <Source
          id="space-finder-candidates-emphasis"
          type="geojson"
          data={featureCollection(
            emphasized.map((candidate) => feature(candidate.geometry, {}, { id: candidate.h3Id })),
          )}
        >
          <Layer
            id="space-finder-candidates-emphasis-fill"
            type="fill"
            paint={{ 'fill-color': '#eab308', 'fill-opacity': 0.35 }}
          />
          <Layer
            id="space-finder-candidates-emphasis-outline"
            type="line"
            paint={{ 'line-color': '#a16207', 'line-width': 4 }}
          />
        </Source>
      )}
    </>
  )
}

export const SourcesLayersSpaceFinder = () => {
  const regionSlug = useRegionSlug()
  const { runId, candidateRunKey, variant } = useSpaceFinderSelection()
  const { spaceFinderMode } = useSpaceFinderModeParam()
  const minAreaDraft = useSpaceFinderMinAreaDraft()
  const scoreMode = spaceFinderMode.score ?? 'kombination'
  // Weights of the run on the map (not the live variant), like the hexagon inspector; the variant
  // only for runs without a snapshot.
  const snapshot = variant?.runs?.find((run) => run.id === runId)?.factorConfigSnapshot
  const bebauungRange = configPointRange(snapshot ?? variant?.factorConfig, 'bebauung')
  const hexagonsOpacityPct = spaceFinderMode.opacity ?? 100
  const minArea = appliedMinAreaM2(
    spaceFinderMode.minArea === true,
    variant?.factorConfig.min_area_m2,
    minAreaDraft,
  )
  const areaFilterOn = minArea > 0
  const { topHexagons } = useSpaceFinderTopHexagons()
  const topIdsByGrid = topHexagons && {
    fine: topHexagons.map((hexagon) => hexagon.h3Id),
    coarse: topHexagons.flatMap((hexagon) => (hexagon.coarseH3Id ? [hexagon.coarseH3Id] : [])),
  }
  const vegetationOn = useSpaceFinderVegetationVisible()
  const vegetationAttribution = useSpaceFinderVegetationAttribution()
  const carriagewaysOn = useSpaceFinderCarriagewaysVisible()
  const censusOn = useSpaceFinderCensusVisible()

  if (runId == null)
    return (
      <>
        <BoundaryHighlightLayer />
        <SpaceFinderOverlayAnchors />
        <UserObstaclesLayer />
      </>
    )

  // MapLibre needs absolute tile URLs (same as private backgrounds in useRegionBackgrounds).
  const vegetationUrl = getAppBaseUrl(spaceFinderTilesPath(regionSlug, 'vegetation', runId))
  const carriagewaysUrl = getAppBaseUrl(spaceFinderTilesPath(regionSlug, 'carriageways', runId))
  const censusUrl = getAppBaseUrl(spaceFinderTilesPath(regionSlug, 'census', runId))

  return (
    <>
      <BoundaryHighlightLayer />
      <SpaceFinderOverlayAnchors />

      {hexagonsOpacityPct > 0 && (
        <>
          {/* Coarse first: each layer attaches right below the ceiling, so fine ends up on top. */}
          {(['coarse', 'fine'] as const).map((grid) => {
            const fillLayerProps = hexagonFillLayerProps(
              grid,
              SPACE_FINDER_SCORE_PROPERTY[scoreMode],
              scoreMode,
              areaFilterOn,
              minArea,
              hexagonsOpacityPct,
              topIdsByGrid?.[grid] ?? null,
              bebauungRange,
            )
            return (
              <Fragment key={grid}>
                <Source
                  id={spaceFinderHexagonsSourceIds[grid]}
                  type="vector"
                  tiles={[
                    getAppBaseUrl(
                      spaceFinderTilesPath(
                        regionSlug,
                        'hexagons',
                        runId,
                        hexagonGridResolution[grid],
                      ),
                    ),
                  ]}
                  promoteId="h3_id"
                  // Tiles only for the zooms the grid is drawn at: coarse z15 tiles are
                  // overzoomed up to FINE_HEXAGON_ZOOM, fine tiles start with the outline preview.
                  {...(grid === 'coarse'
                    ? { maxzoom: HEXAGON_TILES_SPLIT_ZOOM }
                    : { minzoom: HEXAGON_TILES_SPLIT_ZOOM })}
                />
                <Layer {...fillLayerProps} beforeId={spaceFinderOverlayCeilingLayerId} />
                {grid === 'fine' && (
                  <Layer
                    id={fineHexagonOutlineLayerId}
                    source={spaceFinderHexagonsSourceIds.fine}
                    source-layer={spaceFinderHexagonsSourceLayer}
                    type="line"
                    minzoom={FINE_HEXAGON_PREVIEW_ZOOM}
                    maxzoom={FINE_HEXAGON_ZOOM}
                    paint={{
                      'line-color': HEXAGON_OUTLINE_COLOR,
                      'line-width': 1,
                      'line-opacity': [
                        'interpolate',
                        ['linear'],
                        ['zoom'],
                        FINE_HEXAGON_PREVIEW_ZOOM,
                        0,
                        FINE_HEXAGON_ZOOM,
                        1,
                      ],
                    }}
                    beforeId={spaceFinderOverlayCeilingLayerId}
                  />
                )}
                <LayerHighlight
                  {...fillLayerProps}
                  id={getLayerHighlightId(spaceFinderHexagonsLayerIds[grid])}
                  beforeId={spaceFinderOverlayCeilingLayerId}
                />
              </Fragment>
            )
          })}
          {/* After both fills, so the coarse lines also show on top of the fine colors. */}
          <Layer
            id={coarseHexagonOutlineLayerId}
            source={spaceFinderHexagonsSourceIds.coarse}
            source-layer={spaceFinderHexagonsSourceLayer}
            type="line"
            maxzoom={COARSE_GRID_MAX_ZOOM}
            paint={{
              'line-color': HEXAGON_OUTLINE_COLOR,
              'line-width': 1,
              'line-opacity': [
                'interpolate',
                ['linear'],
                ['zoom'],
                FINE_HEXAGON_ZOOM,
                1,
                COARSE_GRID_MAX_ZOOM,
                0,
              ],
            }}
            beforeId={spaceFinderOverlayCeilingLayerId}
          />
          <Layer
            {...hexagonLabelLayerProps(SPACE_FINDER_SCORE_PROPERTY[scoreMode], scoreMode)}
            beforeId={spaceFinderOverlayCeilingLayerId}
          />
        </>
      )}

      {/* After the hexagon layers so the yellow selection outline sits on top. */}
      <CandidateHighlightLayer runKey={candidateRunKey} />

      <UserObstaclesLayer />

      {vegetationOn && (
        <>
          <Source
            id="space-finder-vegetation-source"
            type="vector"
            tiles={[vegetationUrl]}
            attribution={vegetationAttribution ?? undefined}
          />
          <Layer
            id="space-finder-vegetation-fill"
            beforeId={spaceFinderOverlayFloorLayerId}
            source="space-finder-vegetation-source"
            source-layer="space_finder_vegetation"
            type="fill"
            paint={{ 'fill-color': VEGETATION_FILL_COLOR, 'fill-opacity': 0.45 }}
          />
          <Layer
            id="space-finder-vegetation-outline"
            beforeId={spaceFinderOverlayFloorLayerId}
            source="space-finder-vegetation-source"
            source-layer="space_finder_vegetation"
            type="line"
            paint={{ 'line-color': VEGETATION_LINE_COLOR, 'line-width': 0.5, 'line-opacity': 0.8 }}
          />
        </>
      )}

      {carriagewaysOn && (
        <>
          <Source id="space-finder-carriageways-source" type="vector" tiles={[carriagewaysUrl]} />
          <Layer
            id="space-finder-carriageways-fill"
            beforeId={spaceFinderOverlayFloorLayerId}
            source="space-finder-carriageways-source"
            source-layer="space_finder_carriageways"
            type="fill"
            paint={{ 'fill-color': '#b45309', 'fill-opacity': 0.45 }}
          />
          <Layer
            id="space-finder-carriageways-outline"
            beforeId={spaceFinderOverlayFloorLayerId}
            source="space-finder-carriageways-source"
            source-layer="space_finder_carriageways"
            type="line"
            paint={{ 'line-color': '#78350f', 'line-width': 0.5, 'line-opacity': 0.6 }}
          />
        </>
      )}

      {censusOn && (
        <>
          <Source
            id={spaceFinderCensusSourceId}
            type="vector"
            tiles={[censusUrl]}
            attribution={CENSUS_ATTRIBUTION}
          />
          <Layer {...censusCircleLayerProps} beforeId={spaceFinderOverlayFloorLayerId} />
          <Layer {...censusLabelLayerProps} beforeId={spaceFinderOverlayFloorLayerId} />
        </>
      )}
    </>
  )
}
