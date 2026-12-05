import { describe, expect, test } from 'vitest'
import { layoutTrafficSignCard, trafficSignCardMetrics } from './trafficSignCardGeometry'
import { buildTrafficSignLayout } from './trafficSignLayout'

const noAspects = new Map<string, number>()

describe('layoutTrafficSignCard', () => {
  test('one column: sign, then the direction arrow as last row', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: 90, s: 'DE:240' }]),
      new Map([['240', 1]]),
    )
    expect(geometry.width).toBe(120)
    expect(geometry.bodyHeight).toBe(160)
    expect(geometry.height).toBe(160 + trafficSignCardMetrics.tailHeight)
    expect(geometry.shapes).toEqual([
      { kind: 'sign', svgKey: '240', rect: { x: 10, y: 10, width: 100, height: 100 } },
    ])
    expect(geometry.arrows).toEqual([{ x: 60, y: 130, direction: 90 }])
  })

  test('the longer side of a sign is 100 px, the other side follows the aspect', () => {
    const wide = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: null, s: 'DE:1020-30' }]),
      new Map([['1020-30', 2]]),
    )
    expect(wide.shapes[0]?.rect).toEqual({ x: 10, y: 10, width: 100, height: 50 })

    const tall = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: null, s: 'DE:1020-30' }]),
      new Map([['1020-30', 0.5]]),
    )
    expect(tall.shapes[0]?.rect).toEqual({ x: 35, y: 10, width: 50, height: 100 })
  })

  test('a column without direction has no arrow and no arrow height', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: null, s: 'DE:250' }]),
      new Map([['250', 1]]),
    )
    expect(geometry.arrows).toEqual([])
    expect(geometry.bodyHeight).toBe(120)
  })

  test('columns sit side by side and the card is as wide as all of them', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([
        { d: 0, s: 'DE:250' },
        { d: 180, s: 'DE:251' },
      ]),
      new Map([
        ['250', 1],
        ['251', 1],
      ]),
    )
    expect(geometry.width).toBe(220)
    expect(geometry.shapes.map((shape) => shape.rect.x)).toEqual([10, 110])
    expect(geometry.arrows.map((arrow) => arrow.x)).toEqual([60, 160])
  })

  test('a column ends with its arrow below the signs; the card is as high as its tallest column', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([
        { d: 0, s: 'DE:250,DE:251' },
        { d: 180, s: 'DE:251' },
      ]),
      new Map([
        ['250', 1],
        ['251', 1],
      ]),
    )
    // Tallest column: 100 + 100 signs, then the 40 px arrow row.
    expect(geometry.bodyHeight).toBe(10 + 200 + 40 + 10)
    expect(geometry.arrows[0]?.y).toBe(10 + 200 + 20)
    expect(geometry.arrows[1]?.y).toBe(10 + 100 + 20)
  })

  test('a recognised sign without a loaded SVG is drawn as the unknown main sign', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: null, s: 'DE:250' }]),
      noAspects,
    )
    expect(geometry.shapes).toEqual([
      { kind: 'unknownMain', rect: { x: 10, y: 10, width: 100, height: 100 } },
    ])
  })

  test('unknown main and supplementary signs and free text are 100 px wide', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: null, s: 'DE:999999,DE:1099-99,"Freitext"' }]),
      noAspects,
    )
    expect(geometry.shapes).toEqual([
      { kind: 'unknownMain', rect: { x: 10, y: 10, width: 100, height: 100 } },
      { kind: 'unknownSupplementary', rect: { x: 10, y: 110, width: 100, height: 40 } },
      { kind: 'freeText', rect: { x: 10, y: 150, width: 100, height: 40 } },
    ])
  })

  test('the "+n" row comes after the shown items and before the arrow', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([{ d: 90, s: 'DE:101,DE:250,DE:240,DE:350.1,DE:1020-30' }]),
      new Map([
        ['101', 1],
        ['250', 1],
        ['240', 1],
        ['350.1', 1],
      ]),
    )
    expect(geometry.shapes.at(-1)).toEqual({
      kind: 'more',
      count: 1,
      rect: { x: 10, y: 410, width: 100, height: 40 },
    })
    expect(geometry.arrows).toEqual([{ x: 60, y: 470, direction: 90 }])
    expect(geometry.bodyHeight).toBe(10 + 400 + 40 + 40 + 10)
  })

  test('the arrow direction is normalised to 0 to 359 degrees', () => {
    const geometry = layoutTrafficSignCard(
      buildTrafficSignLayout([
        { d: 370, s: 'DE:250' },
        { d: -90, s: 'DE:250' },
      ]),
      new Map([['250', 1]]),
    )
    expect(geometry.arrows.map((arrow) => arrow.direction)).toEqual([10, 270])
  })
})
