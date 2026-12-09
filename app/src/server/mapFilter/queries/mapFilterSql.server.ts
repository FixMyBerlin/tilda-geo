// The map filter conditions as SQL WHERE clauses, for the value counts. They must select the same
// features as the map expression and `mapFilterMatches` (`mapFilter/mapFilterConditions.ts`, whose
// tests compare those two; this SQL has no test against them). See `mapFilter/README.md`.
import {
  type MapFilterCondition,
  mapFilterNeedle,
} from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterConditions'
import { PROPERTY_FILTER_NUMBER_PATTERN } from '@/components/regionen/pageRegionSlug/modes/propertyFilter/propertyFilterCondition'
import { Prisma } from '@/prisma/generated/client'

/** Tables have no `list` tag (`mapFilterKeys.ts`): it is a kind of the static datasets only. */
export type MapFilterTableCondition = Exclude<MapFilterCondition, { kind: 'list' }>

const conditionSql = (condition: MapFilterTableCondition) => {
  const text = Prisma.sql`COALESCE(btrim(tags ->> ${condition.key}), '')`
  switch (condition.kind) {
    case 'values': {
      const listed = Prisma.sql`${text} = ANY(${condition.values}::text[])`
      if (!condition.other) return listed
      return Prisma.sql`(${listed} OR (${text} <> '' AND ${text} <> ALL(${condition.documented}::text[])))`
    }
    case 'text':
      return Prisma.sql`position(${mapFilterNeedle(condition.q)} in lower(${text})) > 0`
    case 'range': {
      // NULL for a value that is no number, so the comparison is not true.
      const number = Prisma.sql`(CASE WHEN ${text} ~ ${PROPERTY_FILTER_NUMBER_PATTERN.source} THEN ${text}::numeric END)`
      const parts = [
        ...(condition.min === undefined ? [] : [Prisma.sql`${number} >= ${condition.min}`]),
        ...(condition.max === undefined ? [] : [Prisma.sql`${number} <= ${condition.max}`]),
      ]
      return Prisma.sql`(${Prisma.join(parts, ' AND ')})`
    }
  }
}

/** Tag names and values are parameters; nothing of the SQL text comes from the conditions. */
export const mapFilterSqlWhere = (conditions: MapFilterTableCondition[]) =>
  conditions.length > 0 ? Prisma.join(conditions.map(conditionSql), ' AND ') : Prisma.sql`TRUE`
