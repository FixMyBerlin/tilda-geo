import { describe, expect, test } from 'vitest'
import { extractOsmTypeIdByConfig } from './extractOsmTypeIdByConfig'

const byId = { osmTypeId: 'id' } as const

describe('extractOsmTypeIdByConfig with osmTypeId', () => {
  test('a sign node links to the node', () => {
    expect(extractOsmTypeIdByConfig({ id: 'node/123' }, byId)).toEqual({
      osmType: 'node',
      osmId: 123,
    })
  })

  test('a sign derived from a way tag links to the way, not to the node in the id', () => {
    expect(extractOsmTypeIdByConfig({ id: 'way/456/789/forward' }, byId)).toEqual({
      osmType: 'way',
      osmId: 456,
    })
  })

  test('a zone area or gap is no OSM object', () => {
    expect(extractOsmTypeIdByConfig({ id: 'area/speed-30/1230_4560' }, byId)).toEqual({
      osmType: null,
      osmId: null,
    })
    expect(extractOsmTypeIdByConfig({ id: 'gap/speed-30/1230_4560' }, byId)).toEqual({
      osmType: null,
      osmId: null,
    })
  })

  test('an unknown prefix, a missing id or a missing config gives no object', () => {
    expect(extractOsmTypeIdByConfig({ id: 'foo/1' }, byId)).toEqual({
      osmType: null,
      osmId: null,
    })
    expect(extractOsmTypeIdByConfig({ id: 'node' }, byId)).toEqual({
      osmType: null,
      osmId: null,
    })
    expect(extractOsmTypeIdByConfig({ id: 'way/456/789/forward' }, undefined)).toEqual({
      osmType: null,
      osmId: null,
    })
  })
})
