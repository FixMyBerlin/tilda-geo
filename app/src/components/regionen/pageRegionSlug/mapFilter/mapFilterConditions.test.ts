import { featureFilter } from '@maplibre/maplibre-gl-style-spec'
import { describe, expect, test } from 'vitest'
import {
  type MapFilterCondition,
  mapFilterConditions,
  mapFilterExpression,
  mapFilterMatches,
} from './mapFilterConditions'
import type { MapFilterKey } from './mapFilterKeys'

const key = (partial: Pick<MapFilterKey, 'key' | 'kind'> & Partial<MapFilterKey>) =>
  ({
    label: partial.key,
    values: [],
    format: 'string',
    subKeys: [],
    ...partial,
  }) satisfies MapFilterKey

const keyIndex = new Map(
  [
    key({
      key: 'surface',
      kind: 'enum',
      values: ['asphalt', 'paving_stones'].map((value) => ({ value, label: value })),
    }),
    key({
      key: 'width_source',
      kind: 'mixed',
      values: ['ALKIS', 'ARCore'].map((value) => ({ value, label: value })),
    }),
    key({
      key: 'routes',
      kind: 'list',
      values: ['Spree', 'Spreeradweg', 'Berlin-Dresden'].map((value) => ({ value, label: value })),
    }),
    key({ key: 'name', kind: 'text' }),
    key({ key: 'width', kind: 'number', format: 'meter' }),
  ].map((entry) => [entry.key, entry]),
)

describe('mapFilterConditions', () => {
  test('drops unknown tags, unknown values and conditions of the wrong shape', () => {
    expect(
      mapFilterConditions(keyIndex, {
        unknown: ['x'],
        surface: ['asphalt', 'nope', ''],
        name: ['a'],
        width: { q: 'a' },
        width_source: { min: 1 },
      }),
    ).toEqual([
      {
        kind: 'values',
        key: 'surface',
        values: ['asphalt', ''],
        other: false,
        documented: ['asphalt', 'paving_stones'],
      },
    ])
  })

  test('"other" is only known to a tag of any value', () => {
    expect(mapFilterConditions(keyIndex, { surface: ['*'] })).toEqual([])
    expect(mapFilterConditions(keyIndex, { width_source: ['*'] })).toMatchObject([
      { values: [], other: true },
    ])
  })

  test('a list tag takes its items and no "other"', () => {
    expect(mapFilterConditions(keyIndex, { routes: ['Spree', 'nope', '*'] })).toEqual([
      { kind: 'list', key: 'routes', values: ['Spree'] },
    ])
  })

  test('text is kept as typed, an empty one narrows nothing', () => {
    expect(mapFilterConditions(keyIndex, { name: { q: ' Haupt ' } })).toEqual([
      { kind: 'text', key: 'name', q: ' Haupt ' },
    ])
    expect(mapFilterConditions(keyIndex, { name: { q: ' ' } })).toEqual([])
  })
})

const features: Record<string, unknown>[] = [
  {},
  { surface: 'asphalt', width: 2.5, name: 'Hauptstraße', width_source: 'ALKIS' },
  { surface: 'paving_stones', width: 1, name: 'Nebenweg', width_source: 'survey' },
  { surface: 'gravel', width: '3', name: '', width_source: '' },
  { surface: null, width: 'wide', name: 'HAUPTWEG' },
  { width: 0 },
  { routes: 'Berlin-Dresden; Spreeradweg' },
  { routes: 'Spreeradweg' },
  { routes: ' Spree ;Berlin-Dresden ' },
  { routes: 'Spree;;Berlin-Dresden' },
]

const filters: Record<string, Parameters<typeof mapFilterConditions>[1]> = {
  none: {},
  oneValue: { surface: ['asphalt'] },
  twoValues: { surface: ['asphalt', 'paving_stones'] },
  missing: { surface: [''] },
  missingOrValue: { surface: ['', 'asphalt'] },
  other: { width_source: ['*'] },
  otherOrValue: { width_source: ['*', 'ALKIS'] },
  otherOrMissing: { width_source: ['*', ''] },
  text: { name: { q: ' Haupt ' } },
  min: { width: { min: 2 } },
  max: { width: { max: 2 } },
  minMax: { width: { min: 0, max: 1 } },
  and: { surface: ['asphalt'], width: { min: 2 }, name: { q: 'str' } },
  andNoMatch: { surface: ['asphalt'], width: { max: 2 } },
  listItem: { routes: ['Spree'] },
  listItems: { routes: ['Spreeradweg', 'Berlin-Dresden'] },
  listMissing: { routes: [''] },
  listMissingOrItem: { routes: ['', 'Spreeradweg'] },
}

describe('mapFilterExpression', () => {
  test.each(Object.entries(filters))(
    '%s selects the same features as mapFilterMatches',
    (_, param) => {
      const conditions: MapFilterCondition[] = mapFilterConditions(keyIndex, param)
      const expression = mapFilterExpression(conditions)
      const matches =
        typeof expression === 'boolean'
          ? () => expression
          : (properties: Record<string, unknown>) =>
              featureFilter(expression, 'filter').filter(
                { zoom: 12 },
                // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a feature for the test, only its properties are read
                { type: 2, properties } as unknown as Parameters<
                  ReturnType<typeof featureFilter>['filter']
                >[1],
              )

      expect(features.map((tags) => matches(tags))).toEqual(
        features.map((tags) => mapFilterMatches(conditions, tags)),
      )
    },
  )

  test('selects what is expected', () => {
    const selected = (name: string) => {
      const conditions = mapFilterConditions(keyIndex, filters[name])
      return features.flatMap((tags, index) => (mapFilterMatches(conditions, tags) ? [index] : []))
    }
    expect(selected('none')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(selected('twoValues')).toEqual([1, 2])
    expect(selected('missing')).toEqual([0, 4, 5, 6, 7, 8, 9])
    expect(selected('other')).toEqual([2])
    expect(selected('otherOrMissing')).toEqual([0, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(selected('text')).toEqual([1, 4])
    expect(selected('min')).toEqual([1, 3])
    expect(selected('minMax')).toEqual([2, 5])
    expect(selected('and')).toEqual([1])
    expect(selected('listItem')).toEqual([8, 9])
    expect(selected('listItems')).toEqual([6, 7, 8, 9])
    expect(selected('listMissing')).toEqual([0, 1, 2, 3, 4, 5])
    expect(selected('listMissingOrItem')).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })
})

describe('id lists', () => {
  const idsKeyIndex = new Map(
    ['route_relations', 'id', 'objectids'].map((name) => [name, key({ key: name, kind: 'ids' })]),
  )
  const idFeatures: Record<string, unknown>[] = [
    {},
    { route_relations: 'bicycle:11,22,33;bus:44' },
    { route_relations: 'bicycle:2788485;bus:1234567' },
    { route_relations: 'bicycle:2788485;radnetz_berlin:Vorrangnetz' },
    { route_relations: 'radnetz_berlin:Ergänzungsnetz' },
    { id: 'way/1' },
    { id: 'way/1/cycleway/left' },
    { objectids: '1,557' },
    { objectids: '557' },
  ]
  const idFilters: Record<string, Parameters<typeof mapFilterConditions>[1]> = {
    firstId: { route_relations: ['11'] },
    middleId: { route_relations: ['22'] },
    lastId: { route_relations: ['33', '44'] },
    partOfAnId: { route_relations: ['278848', '788485', '123456'] },
    pseudoClass: { route_relations: ['radnetz_berlin:Vorrangnetz'] },
    featureId: { id: ['way/1'] },
    featureIds: { id: ['way/1', 'way/1/cycleway/left'] },
    commaId: { objectids: ['557'] },
    partOfACommaId: { objectids: ['55', '5571', '1557'] },
  }
  const selected = (param: Parameters<typeof mapFilterConditions>[1]) => {
    const conditions = mapFilterConditions(idsKeyIndex, param)
    const expression = mapFilterExpression(conditions)
    const byMap = idFeatures.map((properties) =>
      typeof expression === 'boolean'
        ? expression
        : featureFilter(expression, 'filter').filter(
            { zoom: 12 },
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a feature for the test, only its properties are read
            { type: 2, properties } as unknown as Parameters<
              ReturnType<typeof featureFilter>['filter']
            >[1],
          ),
    )
    const byMatches = idFeatures.map((tags) => mapFilterMatches(conditions, tags))
    expect(byMap).toEqual(byMatches)
    return byMatches.flatMap((match, index) => (match ? [index] : []))
  }

  test('match whole entries only, the map as mapFilterMatches', () => {
    expect(selected(idFilters.firstId)).toEqual([1])
    expect(selected(idFilters.middleId)).toEqual([1])
    expect(selected(idFilters.lastId)).toEqual([1])
    expect(selected(idFilters.partOfAnId)).toEqual([])
    expect(selected(idFilters.pseudoClass)).toEqual([3])
    expect(selected(idFilters.featureId)).toEqual([5])
    expect(selected(idFilters.featureIds)).toEqual([5, 6])
    expect(selected(idFilters.commaId)).toEqual([7, 8])
    expect(selected(idFilters.partOfACommaId)).toEqual([])
  })

  test('take any value but the empty one', () => {
    expect(mapFilterConditions(idsKeyIndex, { id: ['way/1', '', 'way/1'] })).toEqual([
      { kind: 'ids', key: 'id', values: ['way/1'] },
    ])
  })
})
