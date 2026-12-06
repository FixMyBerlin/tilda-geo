import type { TrafficSignLayoutColumn } from './trafficSignLayout'

export const trafficSignCardMetrics = {
  cardRadius: 10,
  padding: 10,
  columnWidth: 100,
  signLongerSide: 100,
  unknownMainSize: 100,
  /** Unknown Zusatzzeichen, free text and the "+n" row. */
  wideRowHeight: 40,
  arrowSize: 40,
  tailWidth: 40,
  tailHeight: 20,
} as const

type Rect = { x: number; y: number; width: number; height: number }

export type TrafficSignCardShape =
  | { kind: 'sign'; svgKey: string; rect: Rect }
  | { kind: 'unknownMain'; rect: Rect }
  | { kind: 'unknownSupplementary'; rect: Rect }
  | { kind: 'freeText'; rect: Rect }
  | { kind: 'more'; count: number; rect: Rect }

export type TrafficSignCardArrow = { x: number; y: number; direction: number }

/** All values in CSS pixels at 1x. */
export type TrafficSignCardGeometry = {
  width: number
  bodyHeight: number
  height: number
  shapes: TrafficSignCardShape[]
  arrows: TrafficSignCardArrow[]
}

const normalizeDirection = (direction: number) => ((direction % 360) + 360) % 360

/** A sign is scaled so its longer side has `signLongerSide` px. */
const signSize = (aspect: number) => {
  const side = trafficSignCardMetrics.signLongerSide
  return aspect >= 1
    ? { width: side, height: side / aspect }
    : { width: side * aspect, height: side }
}

/**
 * Lays out the card. `signAspects` maps a `svgKey` to width / height of its loaded SVG. A
 * recognised sign without an aspect (its SVG failed to load) is drawn as an unknown main sign.
 */
export const layoutTrafficSignCard = (
  columns: TrafficSignLayoutColumn[],
  signAspects: ReadonlyMap<string, number>,
) => {
  const { padding, columnWidth, unknownMainSize, wideRowHeight, arrowSize } = trafficSignCardMetrics
  const shapes: TrafficSignCardShape[] = []
  const arrows: TrafficSignCardArrow[] = []
  let contentBottom: number = padding

  columns.forEach((column, columnIndex) => {
    const columnLeft = padding + columnIndex * columnWidth
    let y: number = padding

    const addRow = (width: number, height: number) => {
      const rect = { x: columnLeft + (columnWidth - width) / 2, y, width, height }
      y += height
      return rect
    }

    for (const item of column.items) {
      const aspect = item.type === 'recognized' ? signAspects.get(item.svgKey) : undefined
      if (item.type === 'recognized' && aspect !== undefined) {
        const { width, height } = signSize(aspect)
        shapes.push({ kind: 'sign', svgKey: item.svgKey, rect: addRow(width, height) })
      } else if (item.type === 'unknownSupplementary') {
        shapes.push({
          kind: 'unknownSupplementary',
          rect: addRow(columnWidth, wideRowHeight),
        })
      } else if (item.type === 'freeText') {
        shapes.push({ kind: 'freeText', rect: addRow(columnWidth, wideRowHeight) })
      } else {
        shapes.push({ kind: 'unknownMain', rect: addRow(unknownMainSize, unknownMainSize) })
      }
    }

    if (column.hiddenCount > 0) {
      shapes.push({
        kind: 'more',
        count: column.hiddenCount,
        rect: addRow(columnWidth, wideRowHeight),
      })
    }

    if (column.direction !== null) {
      const rect = addRow(columnWidth, arrowSize)
      arrows.push({
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        direction: normalizeDirection(column.direction),
      })
    }

    contentBottom = Math.max(contentBottom, y)
  })

  const width = padding * 2 + columns.length * columnWidth
  const bodyHeight = contentBottom + padding
  return {
    width,
    bodyHeight,
    height: bodyHeight + trafficSignCardMetrics.tailHeight,
    shapes,
    arrows,
  } satisfies TrafficSignCardGeometry
}
