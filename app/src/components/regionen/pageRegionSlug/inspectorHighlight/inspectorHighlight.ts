import type { ExpressionSpecification } from 'maplibre-gl'
import type { SourcesId } from '../mapData/mapDataSources/sources.const'
import { type RouteRelationHighlight, routeRelationFilter } from '../routeRelations/routeRelations'

/** What the inspector highlights on the map while the user hovers a value. */
export type InspectorHighlight = { type: 'routeRelation'; highlight: RouteRelationHighlight }

type InspectorHighlightSpec = {
  /** The TILDA sources that carry the features of this highlight. */
  isSource: (sourceId: SourcesId) => boolean
  filter: ExpressionSpecification
  color: string
}

// Sources whose tables carry `route_relations` (processing/topics/roads_bikelanes/6_route_relations.sql).
const routeRelationSources: SourcesId[] = [
  'atlas_roads',
  'atlas_roadsPathClasses',
  'atlas_bikelanes',
]

export const inspectorHighlightSpec = (highlight: InspectorHighlight): InspectorHighlightSpec => {
  switch (highlight.type) {
    case 'routeRelation':
      return {
        isSource: (sourceId) => routeRelationSources.includes(sourceId),
        filter: routeRelationFilter(highlight.highlight),
        color: '#c026d3',
      }
  }
}
