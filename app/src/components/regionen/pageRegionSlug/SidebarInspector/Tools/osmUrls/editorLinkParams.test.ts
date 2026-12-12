import { describe, expect, test } from 'vitest'
import { editorBackground, editorPhotoParams, maidUrl, osmEditIdUrl } from './editorLinkParams'

describe('editorBackground', () => {
  test('an Editor Layer Index layer goes by its id', () => {
    const source = { eliId: 'Berlin-2025', tilesUrl: 'https://tiles.codefor.de/{z}/{x}/{y}.png' }
    expect(editorBackground(source, 'maid')).toBe('Berlin-2025')
    expect(editorBackground(source, 'id')).toBe('Berlin-2025')
  })

  test('other layers go as a custom template', () => {
    const source = { tilesUrl: 'https://tiles.codefor.de/berlin-2024-dop20rgbi/{z}/{x}/{y}.png' }
    expect(editorBackground(source, 'maid')).toBe(
      'custom:https://tiles.codefor.de/berlin-2024-dop20rgbi/{z}/{x}/{y}.png',
    )
  })

  test('WMS templates go to MAID only', () => {
    const source = { tilesUrl: 'https://example.org/wms?BBOX={bbox-epsg-3857}&WIDTH=256' }
    expect(editorBackground(source, 'maid')).toBe(`custom:${source.tilesUrl}`)
    expect(editorBackground(source, 'id')).toBeUndefined()
  })

  test('a source marked as holding a key stays in TILDA', () => {
    const source = {
      tilesUrl: 'https://example.org/abc123/{z}/{x}/{y}.png',
      tilesUrlHasKey: true as const,
    }
    expect(editorBackground(source, 'maid')).toBeUndefined()
  })

  test('our keys stay in TILDA', () => {
    const source = {
      tilesUrl: 'https://api.maptiler.eu/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=abc',
    }
    expect(editorBackground(source, 'maid')).toBeUndefined()
    expect(editorBackground(undefined, 'maid')).toBeUndefined()
  })
})

describe('editorPhotoParams', () => {
  test('photos off: no params', () => {
    expect(editorPhotoParams({ providers: [], date: { from: '2024-12-12' } })).toEqual([])
  })

  test('all dates go as an open range', () => {
    expect(editorPhotoParams({ providers: ['mapillary'], date: {} })).toEqual([
      ['photo_overlay', 'mapillary'],
      ['photo_dates', '_'],
    ])
  })

  test('the shown providers with their filters and the open photo', () => {
    expect(
      editorPhotoParams({
        providers: ['mapillary', 'panoramax'],
        date: { from: '2024-12-12' },
        photoType: 'pano',
        photo: { provider: 'mapillary', id: '123' },
      }),
    ).toEqual([
      ['photo_overlay', 'mapillary,panoramax'],
      ['photo_dates', '2024-12-12_'],
      ['photo_type', 'panoramic'],
      ['photo', 'mapillary/123'],
    ])
  })
})

describe('maidUrl', () => {
  test('selects the way at the place, with background and photos', () => {
    expect(
      maidUrl({
        osmType: 'way',
        osmId: 585753318,
        lngLat: [13.437412345, 52.479123456],
        zoom: 18.6,
        background: 'custom:https://tiles.codefor.de/{z}/{x}/{y}.png',
        photoParams: [['photo_overlay', 'mapillary']],
      }),
    ).toBe(
      'https://osm-editor-kit.github.io/maid/maid-bicycle/?map=19/52.479123/13.437412&id=w585753318&bg=custom:https://tiles.codefor.de/{z}/{x}/{y}.png&photo_overlay=mapillary&hashtags=%23TILDA',
    )
  })

  test('nothing without an OSM id', () => {
    expect(maidUrl({ osmType: null, osmId: null, lngLat: [13, 52], zoom: 17 })).toBeUndefined()
  })
})

describe('osmEditIdUrl', () => {
  test('hands background and photos on to iD', () => {
    expect(
      osmEditIdUrl({
        osmType: 'way',
        osmId: 1,
        background: 'Berlin-2025',
        photoParams: [
          ['photo_overlay', 'mapillary'],
          ['photo_type', 'panoramic'],
        ],
      }),
    ).toBe(
      'https://www.openstreetmap.org/edit?way=1#hashtags=%23TILDA&background=Berlin-2025&photo_overlay=mapillary',
    )
  })
})
