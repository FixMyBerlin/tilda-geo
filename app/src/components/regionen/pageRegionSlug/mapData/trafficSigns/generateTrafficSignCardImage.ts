import { loadTrafficSignSvg, loadTrafficSignSvgDimensions } from '@osm-traffic-signs/converter'
import { trafficSignCountryPrefix } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/utils/trafficSignFromTag'
import {
  layoutTrafficSignCard,
  type TrafficSignCardArrow,
  type TrafficSignCardGeometry,
  type TrafficSignCardShape,
  trafficSignCardMetrics,
} from './trafficSignCardGeometry'
import type { TrafficSignCardColumnInput } from './trafficSignCardImageId'
import { buildTrafficSignLayout, layoutSvgKeys } from './trafficSignLayout'

const maxPixelRatio = 2

const cardFill = 'rgba(255, 255, 255, 0.7)'
const white = '#ffffff'
const black = '#000000'
const arrowRing = '#d1d5db'
const arrowShape = '#374151'
const unknownFill = '#9ca3af'
const unknownMainFill = '#6b7280'

type Rect = { x: number; y: number; width: number; height: number }
type LoadedSvg = { image: HTMLImageElement; aspect: number }

const loadSvgUncached = async (svgKey: string) => {
  const [url, dimensions] = await Promise.all([
    loadTrafficSignSvg(trafficSignCountryPrefix, svgKey),
    loadTrafficSignSvgDimensions(trafficSignCountryPrefix, svgKey),
  ])
  if (!url || !dimensions) return undefined
  const image = new Image()
  image.src = url
  await image.decode()
  return { image, aspect: dimensions.width / dimensions.height } satisfies LoadedSvg
}

// One decoded image per sign for all cards. A failed load is dropped, so the next card that needs
// the sign loads it again; the card that failed keeps its placeholder until its tile is reloaded.
const svgBySvgKey = new Map<string, Promise<LoadedSvg | undefined>>()

const loadSvg = (svgKey: string) => {
  const cached = svgBySvgKey.get(svgKey)
  if (cached) return cached
  const loading = loadSvgUncached(svgKey).catch(() => {
    svgBySvgKey.delete(svgKey)
    return undefined
  })
  svgBySvgKey.set(svgKey, loading)
  return loading
}

const loadSvgs = async (svgKeys: string[]) => {
  const entries = await Promise.all(
    svgKeys.map(async (svgKey) => {
      const loaded = await loadSvg(svgKey)
      return [svgKey, loaded] as const
    }),
  )
  return new Map(entries.flatMap(([svgKey, loaded]) => (loaded ? [[svgKey, loaded]] : [])))
}

const drawCardBody = (context: CanvasRenderingContext2D, geometry: TrafficSignCardGeometry) => {
  const { tailWidth, tailHeight, cardRadius } = trafficSignCardMetrics
  context.fillStyle = cardFill
  context.beginPath()
  context.roundRect(0, 0, geometry.width, geometry.bodyHeight, cardRadius)
  context.fill()

  const centerX = geometry.width / 2
  context.beginPath()
  context.moveTo(centerX - tailWidth / 2, geometry.bodyHeight)
  context.lineTo(centerX + tailWidth / 2, geometry.bodyHeight)
  context.lineTo(centerX, geometry.bodyHeight + tailHeight)
  context.closePath()
  context.fill()
}

const drawUnknownMain = (context: CanvasRenderingContext2D, rect: Rect) => {
  const radius = rect.width / 2
  const centerX = rect.x + radius
  const centerY = rect.y + radius
  context.fillStyle = unknownMainFill
  context.beginPath()
  context.arc(centerX, centerY, radius, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = white
  context.font = 'bold 64px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('?', centerX, centerY + 2)
}

const drawShape = (
  context: CanvasRenderingContext2D,
  shape: TrafficSignCardShape,
  loaded: Map<string, LoadedSvg>,
) => {
  const { x, y, width, height } = shape.rect
  const { cardRadius } = trafficSignCardMetrics

  switch (shape.kind) {
    case 'sign': {
      // Only signs with a loaded SVG get the `sign` kind, see `layoutTrafficSignCard`.
      const svg = loaded.get(shape.svgKey)
      if (svg) context.drawImage(svg.image, x, y, width, height)
      return
    }
    case 'unknownMain':
      drawUnknownMain(context, shape.rect)
      return
    case 'unknownSupplementary':
      context.fillStyle = unknownFill
      context.beginPath()
      context.roundRect(x, y, width, height, cardRadius / 2)
      context.fill()
      return
    case 'freeText':
      context.fillStyle = white
      context.strokeStyle = black
      context.lineWidth = 2
      context.beginPath()
      context.roundRect(x + 1, y + 1, width - 2, height - 2, cardRadius / 2)
      context.fill()
      context.stroke()
      context.fillStyle = black
      context.font = 'bold 24px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText('...', x + width / 2, y + height / 2)
      return
    case 'more':
      context.fillStyle = arrowShape
      context.font = 'bold 20px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(`+${shape.count}`, x + width / 2, y + height / 2)
      return
  }
}

const drawArrow = (context: CanvasRenderingContext2D, arrow: TrafficSignCardArrow) => {
  const radius = trafficSignCardMetrics.arrowSize / 2
  context.beginPath()
  context.arc(arrow.x, arrow.y, radius, 0, Math.PI * 2)
  context.fillStyle = white
  context.fill()
  context.beginPath()
  context.arc(arrow.x, arrow.y, radius - 1, 0, Math.PI * 2)
  context.strokeStyle = arrowRing
  context.lineWidth = 2
  context.stroke()

  // The arrow points up at 0 degrees (north); a positive rotation is clockwise on the canvas.
  context.save()
  context.translate(arrow.x, arrow.y)
  context.rotate((arrow.direction * Math.PI) / 180)
  context.beginPath()
  context.moveTo(0, -14)
  context.lineTo(8, -4)
  context.lineTo(2, -4)
  context.lineTo(2, 14)
  context.lineTo(-2, 14)
  context.lineTo(-2, -4)
  context.lineTo(-8, -4)
  context.closePath()
  context.fillStyle = arrowShape
  context.fill()
  context.restore()
}

/**
 * Draws the card for the `columns` of one feature at the device pixel ratio (at most 2). The
 * returned `pixelRatio` belongs to `map.addImage`.
 */
export const generateTrafficSignCardImage = async (columns: TrafficSignCardColumnInput[]) => {
  const layout = buildTrafficSignLayout(columns)
  const loaded = await loadSvgs(layoutSvgKeys(layout))
  const aspects = new Map([...loaded].map(([svgKey, svg]) => [svgKey, svg.aspect]))
  const geometry = layoutTrafficSignCard(layout, aspects)

  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(geometry.width * pixelRatio)
  canvas.height = Math.ceil(geometry.height * pixelRatio)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Traffic sign card: no 2D canvas context')

  context.scale(pixelRatio, pixelRatio)
  drawCardBody(context, geometry)
  for (const shape of geometry.shapes) drawShape(context, shape, loaded)
  for (const arrow of geometry.arrows) drawArrow(context, arrow)

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
  return { imageData, pixelRatio }
}
