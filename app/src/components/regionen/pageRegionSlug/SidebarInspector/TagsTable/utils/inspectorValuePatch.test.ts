import { describe, expect, test } from 'vitest'
import type { MapFilterKey } from '../../../mapFilter/mapFilterKeys'
import { inspectorValuePatch } from './inspectorValuePatch'

const key = (key: string, kind: MapFilterKey['kind'], values: string[] = []) =>
  ({
    key,
    kind,
    label: key,
    values: values.map((value) => ({ value, label: value })),
    format: 'string',
    subKeys: [],
  }) satisfies MapFilterKey

const dataset = {
  id: 'bikelanes',
  keys: [
    key('surface', 'enum', ['asphalt', 'gravel']),
    key('routes', 'list', ['Spree', 'Havel']),
    key('width', 'number'),
    key('name', 'text'),
    key('objectids', 'ids'),
  ],
}

describe('inspectorValuePatch', () => {
  test('a documented value filters the dataset of the feature', () => {
    expect(inspectorValuePatch(dataset, { surface: 'asphalt' }, 'surface', 'asphalt')).toEqual({
      bikelanes: { surface: ['asphalt'] },
    })
  })

  test('each item of a list filters on its own', () => {
    expect(inspectorValuePatch(dataset, { routes: 'Spree; Havel' }, 'routes', 'Havel')).toEqual({
      bikelanes: { routes: ['Havel'] },
    })
  })

  test('each entry of an id list filters on its own', () => {
    expect(inspectorValuePatch(dataset, { objectids: '1;557' }, 'objectids', '557')).toEqual({
      bikelanes: { objectids: ['557'] },
    })
  })

  test('is empty for what the map filter cannot take', () => {
    const properties = { surface: 'asphalt;gravel', width: 2, name: 'A', osm_id: 'way/1' }
    // One item of a value that is filtered as a whole would rule out the feature itself.
    expect(inspectorValuePatch(dataset, properties, 'surface', 'asphalt')).toEqual({})
    expect(inspectorValuePatch(dataset, { surface: 'mud' }, 'surface', 'mud')).toEqual({})
    expect(inspectorValuePatch(dataset, properties, 'width', 2)).toEqual({})
    expect(inspectorValuePatch(dataset, properties, 'name', 'A')).toEqual({})
    expect(inspectorValuePatch(dataset, properties, 'osm_id', 'way/1')).toEqual({})
    expect(inspectorValuePatch(dataset, {}, 'surface', undefined)).toEqual({})
    expect(inspectorValuePatch(undefined, properties, 'surface', 'asphalt')).toEqual({})
  })
})
