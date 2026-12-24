import { describe, expect, test } from 'vitest'
import { tilesCompleteZoom } from './tilesCompleteZoom'

describe('tilesCompleteZoom', () => {
  test('is the zoom after the last one that leaves objects out', () => {
    const strategies = [
      {},
      { dropped_by_rate: 9, dropped_as_needed: 4 },
      { dropped_by_rate: 2 },
      {},
    ]
    expect(tilesCompleteZoom({ strategies }, 3)).toBe(3)
  })

  test('is 0 when no object is left out', () => {
    const strategies = [{}, { tile_size_desired: 500 }, { dropped_by_rate: 0 }]
    expect(tilesCompleteZoom({ strategies }, 2)).toBe(0)
  })

  test('is never reached when the highest zoom leaves objects out', () => {
    expect(tilesCompleteZoom({ strategies: [{}, { coalesced_as_needed: 1 }] }, 1)).toBe(
      Number.POSITIVE_INFINITY,
    )
  })

  test('counts merged small areas, but not the few slivers at tile borders', () => {
    const tilestats = { layers: [{ count: 1000 }] }
    const strategies = [{ tiny_polygons: 900 }, { tiny_polygons: 101 }, { tiny_polygons: 100 }]
    expect(tilesCompleteZoom({ strategies, tilestats }, 3)).toBe(2)
    expect(tilesCompleteZoom({ strategies }, 3)).toBe(0)
  })

  test('is unknown when the file does not say', () => {
    expect(tilesCompleteZoom({ name: 'Bäume' }, 14)).toBeUndefined()
    expect(tilesCompleteZoom(undefined, 14)).toBeUndefined()
  })
})
