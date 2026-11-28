import { describe, expect, test } from 'vitest'
import { routeRelationFilter } from '../routeRelations/routeRelations'
import { inspectorHighlightSpec } from './inspectorHighlight'

describe('inspectorHighlightSpec', () => {
  test('route relations use the way sources and the route filter', () => {
    const spec = inspectorHighlightSpec({ type: 'routeRelation', highlight: { relationId: 42 } })
    expect(spec.filter).toEqual(routeRelationFilter({ relationId: 42 }))
    expect(spec.isSource('atlas_bikelanes')).toBe(true)
    expect(spec.isSource('atlas_bicycleParking')).toBe(false)
  })
})
