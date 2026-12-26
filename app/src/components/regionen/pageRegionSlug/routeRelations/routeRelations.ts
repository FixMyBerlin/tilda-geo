import {
  type PseudoRouteRelationType,
  pseudoRouteRelationTypes,
  type RouteRelationType,
  routeRelationTypes,
} from '@/data/processingTypes/routeRelationTypes.const'

export type RouteRelationGroup = {
  route: RouteRelationType
  relationIds: number[]
}

type PseudoRouteRelation = {
  group: PseudoRouteRelationType
  value: string
}

export const routeRelationsKey = 'route_relations'

const isRouteRelationType = (name: string): name is RouteRelationType =>
  Object.hasOwn(routeRelationTypes, name)

const isPseudoRouteRelationType = (name: string): name is PseudoRouteRelationType =>
  Object.hasOwn(pseudoRouteRelationTypes, name)

/**
 * Splits `tags.route_relations` as processing writes it, e.g.
 * `bicycle:2788485,12138805;bus:1234567;radnetz_berlin:Vorrangnetz`, into OSM routes and pseudo
 * relations (one class per line).
 */
export const parseRouteRelations = (value: string | undefined) => {
  const groups = (value?.split(';') ?? []).map((group) => {
    const [name = '', entries = ''] = group.split(':')
    return { name, entries }
  })
  return {
    routes: groups.flatMap(({ name, entries }) =>
      isRouteRelationType(name)
        ? [
            {
              route: name,
              relationIds: entries.split(',').map(Number),
            } satisfies RouteRelationGroup,
          ]
        : [],
    ),
    pseudo: groups.flatMap(({ name, entries }) =>
      isPseudoRouteRelationType(name)
        ? [{ group: name, value: entries } satisfies PseudoRouteRelation]
        : [],
    ),
  }
}

type RouteRelationDetail = { ref: string | null; name: string | null }

export const routeRelationTitle = (relationId: number, detail?: RouteRelationDetail) =>
  [detail?.ref, detail?.name].filter(Boolean).join(' – ') || `relation/${relationId}`

const routeTypes = Object.keys(routeRelationTypes).filter(isRouteRelationType)

/**
 * The values of a map filter on `route_relations`, which are entries without their group: a
 * relation id, or a pseudo class as `<group>:<class>`. The ids are asked for as every route type;
 * a relation is in the table of one of them only.
 */
export const parseRouteRelationValues = (values: string[]) => {
  const relationIds = values.filter((value) => /^[1-9]\d{0,14}$/.test(value)).map(Number)
  return {
    groups:
      relationIds.length > 0
        ? routeTypes.map((route) => ({ route, relationIds }) satisfies RouteRelationGroup)
        : [],
    pseudoLabels: values.flatMap((value) =>
      parseRouteRelations(value).pseudo.map(
        (pseudo) =>
          [value, `${pseudoRouteRelationTypes[pseudo.group].label}: ${pseudo.value}`] as const,
      ),
    ),
  }
}
