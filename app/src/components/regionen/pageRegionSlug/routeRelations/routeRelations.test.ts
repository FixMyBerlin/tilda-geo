import { describe, expect, test } from 'vitest'
import { parseRouteRelations, parseRouteRelationValues } from './routeRelations'

describe('parseRouteRelations', () => {
  test('splits OSM routes and pseudo relations', () => {
    expect(
      parseRouteRelations('bicycle:2788485,12138805;bus:1234567;radnetz_berlin:Ergänzungsnetz'),
    ).toEqual({
      routes: [
        { route: 'bicycle', relationIds: [2788485, 12138805] },
        { route: 'bus', relationIds: [1234567] },
      ],
      pseudo: [{ group: 'radnetz_berlin', value: 'Ergänzungsnetz' }],
    })
  })

  test('returns empty lists without a value', () => {
    expect(parseRouteRelations(undefined)).toEqual({ routes: [], pseudo: [] })
  })
})

describe('parseRouteRelationValues', () => {
  test('asks for relation ids as every route type and labels pseudo classes itself', () => {
    const { groups, pseudoLabels } = parseRouteRelationValues([
      '11612537',
      'radnetz_berlin:Vorrangnetz',
      'abc',
    ])
    expect(groups.map(({ route }) => route)).toEqual(['bicycle', 'mtb', 'bus', 'foot', 'hiking'])
    expect(groups.every(({ relationIds }) => relationIds.join() === '11612537')).toBe(true)
    expect(pseudoLabels).toEqual([['radnetz_berlin:Vorrangnetz', 'Radnetz Berlin: Vorrangnetz']])
    expect(parseRouteRelationValues(['radnetz_berlin:Vorrangnetz']).groups).toEqual([])
  })
})
