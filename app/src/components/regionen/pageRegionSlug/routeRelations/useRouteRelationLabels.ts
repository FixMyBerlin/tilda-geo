import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { routeRelationsQueryOptions } from '@/server/route-relations/routeRelationsQueryOptions'
import { parseRouteRelationValues, routeRelationTitle } from './routeRelations'

/**
 * The names of routes and network classes by their value in the map filter. A route has none until
 * its name is loaded.
 */
export const useRouteRelationLabels = (values: string[]) => {
  const { groups, pseudoLabels } = parseRouteRelationValues(values)
  const { data: details = [] } = useQuery({
    ...routeRelationsQueryOptions(groups),
    enabled: groups.length > 0,
    // The routes already named keep their name while an added one loads.
    placeholderData: keepPreviousData,
  })
  return new Map([
    ...details.map(
      (detail) =>
        [String(detail.relationId), routeRelationTitle(detail.relationId, detail)] as const,
    ),
    ...pseudoLabels,
  ])
}
