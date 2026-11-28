import type { ExpressionSpecification } from 'maplibre-gl'
import type { SourcesId } from '../mapData/mapDataSources/sources.const'
import { getSourceData } from '../mapData/utils/getMapDataUtils'
import { type RouteRelationHighlight, routeRelationFilter } from '../routeRelations/routeRelations'
import { tildaFeaturesFilter } from './tildaFeatures'

/** What the inspector highlights on the map while the user hovers a value. */
export type InspectorHighlight =
  /** One entry of `route_relations`: an OSM route relation or a pseudo relation (network class from the pseudo-tag CSVs) */
  | { type: 'routeRelations'; entry: RouteRelationHighlight }
  /** TILDA feature ids from a static dataset, see `inspector.relatedTildaFeatures` */
  | { type: 'tildaFeatures'; featureIds: string[] }

type InspectorHighlightSpec = {
  /** The TILDA sources that carry the features of this highlight. */
  isSource: (sourceId: SourcesId) => boolean
  filter: ExpressionSpecification | boolean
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
    case 'routeRelations':
      return {
        isSource: (sourceId) => routeRelationSources.includes(sourceId),
        filter: routeRelationFilter(highlight.entry),
        color: '#c026d3', // fuchsia-600
      }
    case 'tildaFeatures':
      return {
        // All TILDA sources whose features are identified by the TILDA feature id. The highlight
        // is a line layer, so it draws nothing on point sources.
        isSource: (sourceId) => getSourceData(sourceId).promoteId === 'id',
        filter: tildaFeaturesFilter(highlight.featureIds),
        color: '#ec4899', // pink-500
      }
  }
}
