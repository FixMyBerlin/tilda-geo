import type { ExpressionSpecification } from 'maplibre-gl'
import { Layer, type LayerProps } from 'react-map-gl/maplibre'
import { useBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBackgroundParam'
import {
  beforeIdOnBackground,
  type LayerPosition,
} from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/beforeId'
import type { MapFilterTable } from './mapFilterDatasets.const'
import {
  useMapFilterLayerFilters,
  useMapFilterStaticLayerFilters,
} from './useMapFilterLayerFilters'
import { useMapFilterParamValue } from './useMapFilterParam'

// Darker than the streets of the basemap, so what is ruled out stays readable as data. Lines and
// points are thinner, smaller and fainter than most styled layers, so the matches stand out.
const REST_COLOR = '#6b7280'

const fillPosition = 'landuse' satisfies LayerPosition
const linePosition = 'boundary_country' satisfies LayerPosition

type RestLayersParams = {
  id: string
  source: string
  sourceLayer?: string
  rest: ExpressionSpecification
  minzoom: number
  /** `any`: the dataset can hold every geometry, so each layer only draws its own. */
  geometry: MapFilterTable['geometry'] | 'any'
}

const restLayers = (
  { id, source, sourceLayer, rest, minzoom, geometry }: RestLayersParams,
  backgroundId: string | undefined,
) => {
  const base = (geometryType?: 'Point' | 'LineString' | 'Polygon') => ({
    source,
    ...(sourceLayer && { 'source-layer': sourceLayer }),
    ...(minzoom && { minzoom }),
    filter:
      geometry === 'any' && geometryType
        ? (['all', ['==', ['geometry-type'], geometryType], rest] satisfies ExpressionSpecification)
        : rest,
  })
  const line: LayerProps = {
    ...base('LineString'),
    id: `${id}--line`,
    type: 'line',
    beforeId: beforeIdOnBackground(linePosition, backgroundId),
    layout: { 'line-cap': 'round' },
    paint: {
      'line-color': REST_COLOR,
      'line-opacity': 0.6,
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.75, 16, 1.75],
    },
  }
  const fill: LayerProps = {
    ...base('Polygon'),
    id: `${id}--fill`,
    type: 'fill',
    beforeId: beforeIdOnBackground(fillPosition, backgroundId),
    paint: { 'fill-color': REST_COLOR, 'fill-opacity': 0.25 },
  }
  const outline: LayerProps = {
    ...base('Polygon'),
    id: `${id}--outline`,
    type: 'line',
    beforeId: beforeIdOnBackground(linePosition, backgroundId),
    paint: { 'line-color': REST_COLOR, 'line-opacity': 0.6, 'line-width': 1 },
  }
  const points: LayerProps = {
    ...base('Point'),
    id: `${id}--points`,
    type: 'circle',
    beforeId: beforeIdOnBackground(linePosition, backgroundId),
    paint: {
      'circle-color': REST_COLOR,
      'circle-opacity': 0.45,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 0.75, 17, 2.5],
    },
  }
  const layersByGeometry: Record<RestLayersParams['geometry'], LayerProps[]> = {
    line: [line],
    area: [fill, outline],
    point: [points],
    any: [fill, outline, line, points],
  }
  return layersByGeometry[geometry]
}

/**
 * What the map filter rules out, in grey, below the styled layers. Not interactive. Nothing when it
 * is hidden.
 */
export const LayersMapFilterRest = () => {
  const layerFilters = useMapFilterLayerFilters()
  const staticLayerFilters = useMapFilterStaticLayerFilters()
  const { backgroundParam } = useBackgroundParam()
  const { unmatched } = useMapFilterParamValue()
  if (unmatched === 'hidden') return null

  const restLayerParams: RestLayersParams[] = [
    ...layerFilters.map(({ table, rest, sourceKey, minzoom }) => ({
      id: `mapfilter--${table.table}`,
      source: sourceKey,
      sourceLayer: table.table,
      rest,
      minzoom,
      geometry: table.geometry,
    })),
    ...staticLayerFilters.map(({ sourceKey, sourceLayer, rest, minzoom }) => ({
      id: `mapfilter--static--${sourceKey}`,
      source: sourceKey,
      sourceLayer,
      rest,
      minzoom,
      geometry: 'any' as const,
    })),
  ]

  return (
    <>
      {restLayerParams
        .flatMap((params) => restLayers(params, backgroundParam))
        .map((layerProps) => (
          <Layer key={layerProps.id} {...layerProps} />
        ))}
    </>
  )
}
