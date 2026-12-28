import { describe, expect, test } from 'vitest'
import { parseDirectSearch } from './parseDirectSearch'

describe('parseDirectSearch()', () => {
  test.each([
    ['19/52.499094/13.464331', 19],
    ['52.499094/13.464331', 17],
    ['52.499094, 13.464331', 17],
    [' 52.499094 13.464331 ', 17],
  ])('coordinates %j', (input, zoom) => {
    expect(parseDirectSearch(input)).toEqual({
      type: 'coordinates',
      zoom,
      lat: 52.499094,
      lng: 13.464331,
    })
  })

  test.each([
    ['way/24021390', 'way', 24021390],
    ['w24021390', 'way', 24021390],
    ['W/24021390', 'way', 24021390],
    ['node/1', 'node', 1],
    ['n1', 'node', 1],
    ['relation/62422', 'relation', 62422],
    ['r62422', 'relation', 62422],
  ])('OSM id %j', (input, osmType, osmId) => {
    expect(parseDirectSearch(input)).toEqual({ type: 'osm', osmType, osmId })
  })

  test.each([
    '',
    'Weg 3',
    'w',
    'way/0',
    'way/12a',
    'way/1234567890123456',
    '12043 Berlin',
    '12043',
    '10/12',
    '1/2',
    '95.1/13.4',
    '30/52.4/13.4',
    'Karl-Marx-Straße 12',
  ])('leaves %j to the place search', (input) => {
    expect(parseDirectSearch(input)).toBeNull()
  })
})
