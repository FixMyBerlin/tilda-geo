import type { ExpressionSpecification } from 'maplibre-gl'
import type { LayerProps } from 'react-map-gl/maplibre'
import type { LayerPosition } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/beforeId'

// Both opaque and light, not dark and transparent: several layers of a style often draw the same
// line, and points overlap, which would add up to a darker grey.
const REST_COLOR = '#868b97'
const REST_FILL_COLOR = '#6b7280'

/** A share of what the style draws, and never more than `max`. */
const SIZES = {
  'line-width': { share: 0.6, max: 1.75, styleDefault: 1 },
  'circle-radius': { share: 0.7, max: 2.5, styleDefault: 5 },
  'fill-opacity': { share: 0.5, max: 0.25, styleDefault: 1 },
}

const ICON_RADIUS: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  10,
  0.75,
  17,
  2.5,
]

const isZoomCurve = (value: unknown[]) => {
  const input = value[0] === 'interpolate' ? value[2] : value[0] === 'step' ? value[1] : undefined
  return Array.isArray(input) && input[0] === 'zoom'
}

/**
 * The value of a style, made smaller. MapLibre only takes `zoom` in the outermost `interpolate` or
 * `step`, so there each output is made smaller instead of the whole.
 */
export const restSize = (property: keyof typeof SIZES, styled: unknown) => {
  const { share, max, styleDefault } = SIZES[property]
  const smaller = (value: unknown) =>
    typeof value === 'number' ? Math.min(value * share, max) : ['min', ['*', value, share], max]
  const value = styled ?? styleDefault
  if (!Array.isArray(value) || !isZoomCurve(value)) return smaller(value)
  // `interpolate, type, zoom, stop, output, …` and `step, zoom, output, stop, output, …`
  const firstOutput = value[0] === 'interpolate' ? 4 : 2
  return value.map((part: unknown, index) =>
    index >= firstOutput && (index - firstOutput) % 2 === 0 ? smaller(part) : part,
  )
}

/** A layer of a style that is on the map, of a TILDA category or a static dataset. */
export type StyledLayer = {
  type: string
  // The layers of uploads and categories have types of their own, so their values are unknown here.
  paint?: Record<string, unknown>
  layout?: Record<string, unknown>
  filter?: unknown
  minzoom?: number
  maxzoom?: number
  interactive?: false
}

type RestLayersParams = {
  /** Together with `sourceLayer` the start of the layer ids. */
  source: string
  sourceLayer?: string
  layers: StyledLayer[]
  /** What the map filter rules out. */
  rest: ExpressionSpecification
  /** Below it the map filter does not apply. */
  minzoom: number
  /** Whether the inspector shows the data. */
  interactive: boolean
}

type RestType = 'fill' | 'line' | 'circle'

type MapFilterRestLayer = {
  layerProps: LayerProps & { id: string }
  position: LayerPosition
  /** Drawn by `LayerHighlight`: invisible until the feature is hovered or selected. */
  highlight: boolean
  /** Part of `interactiveLayerIds`. */
  interactive: boolean
}

const idPrefix = 'mapfilter--'

export const isMapFilterRestLayer = (layerId: string) => layerId.startsWith(idPrefix)

const MAX_ZOOM = 24

const LINE_GEOMETRY = ['line-offset', 'line-gap-width']

const pick = (paint: Record<string, unknown>, properties: string[]) =>
  Object.fromEntries(
    properties.flatMap((property) =>
      paint[property] === undefined ? [] : [[property, paint[property]] as const],
    ),
  )

/** Icons and names only for the zooms in which the style does not draw the point itself. */
const withoutIconsOnCircles = (layers: StyledLayer[]) => {
  const circles = layers.filter(
    ({ type, paint }) => type === 'circle' && paint?.['circle-opacity'] !== 0,
  )
  return layers.flatMap((layer) => {
    if (layer.type !== 'symbol') return [layer]
    let ranges = [{ minzoom: layer.minzoom ?? 0, maxzoom: layer.maxzoom ?? MAX_ZOOM }]
    for (const { minzoom: from = 0, maxzoom: to = MAX_ZOOM } of circles) {
      ranges = ranges
        .flatMap(({ minzoom, maxzoom }) => [
          { minzoom, maxzoom: Math.min(maxzoom, from) },
          { minzoom: Math.max(minzoom, to), maxzoom },
        ])
        .filter(({ minzoom, maxzoom }) => minzoom < maxzoom)
    }
    return ranges.map((range) => ({ ...layer, ...range }))
  })
}

const isPoint: ExpressionSpecification = ['==', ['geometry-type'], 'Point']

/** How the rest of one styled layer is drawn; `undefined` when it is not. */
const restOfLayer = ({ type, paint = {}, layout = {} }: StyledLayer) => {
  switch (type) {
    case 'fill':
      return {
        type: 'fill' as const,
        paint: {
          'fill-color': REST_FILL_COLOR,
          'fill-opacity': restSize('fill-opacity', paint['fill-opacity']),
        },
      }
    case 'line':
      // An invisible layer that only makes the line easier to click.
      if (paint['line-opacity'] === 0) return undefined
      return {
        type: 'line' as const,
        paint: {
          'line-color': REST_COLOR,
          'line-opacity': paint['line-opacity'] ?? 1,
          'line-width': restSize('line-width', paint['line-width']),
          ...pick(paint, LINE_GEOMETRY),
        },
      }
    case 'circle':
      if (paint['circle-opacity'] === 0) return undefined
      return {
        type: 'circle' as const,
        paint: {
          'circle-color': REST_COLOR,
          'circle-opacity': paint['circle-opacity'] ?? 1,
          'circle-radius': restSize('circle-radius', paint['circle-radius']),
          ...pick(paint, ['circle-translate']),
        },
      }
    case 'symbol':
      // A point that only has an icon or a name keeps a dot. Along a line the line is drawn.
      if (layout['symbol-placement'] !== undefined) return undefined
      return {
        type: 'circle' as const,
        paint: { 'circle-color': REST_COLOR, 'circle-radius': ICON_RADIUS },
        geometry: isPoint,
      }
    default:
      return undefined
  }
}

/**
 * The highlight of the rest of one styled layer, as large as in the style. It is also what the
 * mouse hits, because the grey line or point is too small for that. The highlight of an area is a
 * ring, so there the grey area takes the click.
 */
const highlightOfLayer = ({ type, paint = {}, layout = {} }: StyledLayer) => {
  switch (type) {
    case 'fill':
      return { type: 'fill' as const, paint: {} }
    case 'line':
      return { type: 'line' as const, paint: pick(paint, ['line-width', ...LINE_GEOMETRY]) }
    case 'circle':
      return { type: 'circle' as const, paint: pick(paint, ['circle-radius', 'circle-translate']) }
    case 'symbol':
      if (layout['symbol-placement'] !== undefined) return undefined
      return { type: 'circle' as const, paint: { 'circle-radius': 8 }, geometry: isPoint }
    default:
      return undefined
  }
}

type Group = {
  type: RestType
  paint: Record<string, unknown>
  minzoom: number
  maxzoom: number | undefined
  highlight: boolean
  interactive: boolean
  filters: unknown[]
}

const DRAW_ORDER: RestType[] = ['fill', 'line', 'circle']

/**
 * The grey layers of one source layer: what the styled layers would show without the map filter,
 * in grey, in the same place, thinner and smaller. Then their highlights, where the style is
 * interactive. Styled layers that only differ in color share one grey layer.
 */
export const mapFilterRestLayers = ({
  source,
  sourceLayer,
  layers,
  rest,
  minzoom: filterMinzoom,
  interactive: sourceInteractive,
}: RestLayersParams) => {
  const groups = new Map<string, Group>()
  for (const layer of withoutIconsOnCircles(layers)) {
    const minzoom = Math.max(layer.minzoom ?? 0, filterMinzoom)
    const { maxzoom } = layer
    if (maxzoom !== undefined && maxzoom <= minzoom) continue
    const layerInteractive = sourceInteractive && layer.interactive !== false
    const styleFilter = layer.filter ?? true
    for (const highlight of [false, true]) {
      if (highlight && !layerInteractive) continue
      const drawn = highlight ? highlightOfLayer(layer) : restOfLayer(layer)
      if (!drawn) continue
      const { type, paint, geometry } = { geometry: undefined, ...drawn }
      const interactive = layerInteractive && highlight === (type !== 'fill')
      const filter = geometry ? ['all', geometry, styleFilter] : styleFilter
      const key = JSON.stringify([type, paint, minzoom, maxzoom, highlight, interactive])
      const group = groups.get(key)
      if (group) group.filters.push(filter)
      else {
        groups.set(key, {
          type,
          paint,
          minzoom,
          maxzoom,
          highlight,
          interactive,
          filters: [filter],
        })
      }
    }
  }

  return [false, true].flatMap((highlight) =>
    DRAW_ORDER.flatMap((type) =>
      [...groups.values()]
        .filter((group) => group.type === type && group.highlight === highlight)
        .map(({ paint, minzoom, maxzoom, filters, interactive }, index): MapFilterRestLayer => {
          const kind = highlight ? `${type}-highlight` : type
          return {
            layerProps: {
              id: `${idPrefix}${source}--${sourceLayer ?? 'all'}--${kind}-${index}`,
              type,
              source,
              ...(sourceLayer && { 'source-layer': sourceLayer }),
              filter: ['all', ['any', ...filters], rest],
              minzoom,
              // MapLibre keeps the old zoom range when a prop goes missing.
              maxzoom: maxzoom ?? MAX_ZOOM,
              paint,
              ...(type === 'line' && { layout: { 'line-cap': 'round' } }),
            } as MapFilterRestLayer['layerProps'],
            position: type === 'fill' && !highlight ? 'landuse' : 'boundary_country',
            highlight,
            interactive,
          }
        }),
    ),
  )
}
