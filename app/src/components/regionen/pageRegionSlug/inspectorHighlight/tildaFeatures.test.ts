import { describe, expect, test } from 'vitest'
import { parseTildaFeatureIds, tildaFeaturesFilter } from './tildaFeatures'

describe('parseTildaFeatureIds', () => {
  test('groups feature ids by OSM element', () => {
    expect(
      parseTildaFeatureIds(
        'way/2/cycleway/left;way/1;way/2/cycleway/left; way/2 ;way/1/sidewalk/right',
      ),
    ).toEqual([
      {
        osmType: 'way',
        osmId: 2,
        featureIds: ['way/2/cycleway/left', 'way/2/cycleway/left', 'way/2'],
      },
      { osmType: 'way', osmId: 1, featureIds: ['way/1', 'way/1/sidewalk/right'] },
    ])
  })

  test('drops entries that are no TILDA feature id', () => {
    expect(parseTildaFeatureIds('way/abc;;foo/1;way/;relation/5')).toEqual([
      { osmType: 'relation', osmId: 5, featureIds: ['relation/5'] },
    ])
  })

  test('returns an empty list without a string', () => {
    expect(parseTildaFeatureIds(undefined)).toEqual([])
    expect(parseTildaFeatureIds(null)).toEqual([])
    expect(parseTildaFeatureIds(12)).toEqual([])
    expect(parseTildaFeatureIds('')).toEqual([])
  })
})

describe('tildaFeaturesFilter', () => {
  test('matches the unique ids on the `id` property', () => {
    expect(tildaFeaturesFilter(['way/1', 'way/2', 'way/1'])).toEqual([
      'match',
      ['get', 'id'],
      ['way/1', 'way/2'],
      true,
      false,
    ])
  })

  test('matches nothing without ids', () => {
    expect(tildaFeaturesFilter([])).toBe(false)
  })
})
