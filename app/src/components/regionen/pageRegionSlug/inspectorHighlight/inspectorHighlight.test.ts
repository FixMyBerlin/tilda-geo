import { describe, expect, test } from 'vitest'
import { routeRelationFilter } from '../routeRelations/routeRelations'
import { inspectorHighlightSpec } from './inspectorHighlight'

describe('inspectorHighlightSpec', () => {
  test('route_relations entries use the way sources and the route filter', () => {
    const spec = inspectorHighlightSpec({ type: 'routeRelations', entry: { relationId: 42 } })
    expect(spec.filter).toEqual(routeRelationFilter({ relationId: 42 }))
    const pseudo = { group: 'radnetz_berlin', value: 'Vorrangnetz' } as const
    expect(inspectorHighlightSpec({ type: 'routeRelations', entry: pseudo }).filter).toEqual(
      routeRelationFilter(pseudo),
    )
    expect(spec.isSource('atlas_bikelanes')).toBe(true)
    expect(spec.isSource('atlas_bicycleParking')).toBe(false)
  })

  test('TILDA features use all sources with the TILDA feature id', () => {
    const spec = inspectorHighlightSpec({ type: 'tildaFeatures', featureIds: ['way/1'] })
    expect(spec.isSource('atlas_bikelanes')).toBe(true)
    expect(spec.isSource('atlas_roads')).toBe(true)
  })
})
