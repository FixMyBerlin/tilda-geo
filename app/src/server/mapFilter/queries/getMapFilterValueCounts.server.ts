import { z } from 'zod'
import {
  mapFilterConditions,
  mapFilterKeyIndex,
} from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterConditions'
import { mapFilterTablesForCategories } from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterDatasets.const'
import { mapFilterKeysOfTable } from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterKeys'
import { zodPropertyFilterConditions } from '@/components/regionen/pageRegionSlug/modes/propertyFilter/propertyFilterCondition'
import { bboxSchema } from '@/lib/bboxSchema'
import { Prisma } from '@/prisma/generated/client'
import { getAppSession } from '@/server/auth/session.server'
import { checkRegionAuthorization } from '@/server/authorization/checkRegionAuthorization.server'
import { getRegion } from '@/server/regions/queries/getRegion.server'
import { withStatementTimeout } from '@/server/withStatementTimeout.server'
import {
  mapFilterSqlValue,
  mapFilterSqlWhere,
  type MapFilterTableCondition,
} from './mapFilterSql.server'

const STATEMENT_TIMEOUT_MS = 5_000

/**
 * The largest map view that is counted, in square degrees: about zoom 10 on a wide screen (zoom 11
 * is about 0.2). Larger views read too many rows. The client only asks from zoom 11 on.
 */
const MAX_BBOX_SQUARE_DEGREES = 0.5

/** More values than this are not counted one by one; the rest has no count. */
const MAX_VALUES = 200

export const MapFilterValueCountsSchema = z.object({
  regionSlug: z.string(),
  table: z.string(),
  key: z.string(),
  bbox: bboxSchema,
  param: zodPropertyFilterConditions.optional(),
})

const rowSchema = z.object({
  value: z.string().nullable(),
  count: z.coerce.number().nullable(),
  total: z.coerce.number(),
  matching: z.coerce.number(),
})

/**
 * Per value of one tag, how many features of the map view match the conditions on the other
 * tags; and how many features there are and match all conditions. `unavailable` when the region,
 * table or tag is not one the caller can count.
 */
export async function getMapFilterValueCounts(
  input: z.infer<typeof MapFilterValueCountsSchema>,
  headers: Headers,
) {
  const { regionSlug, table: tableId, key, bbox, param } = input
  if ((bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) > MAX_BBOX_SQUARE_DEGREES) {
    return { status: 'tooLarge' as const }
  }

  const appSession = await getAppSession(headers)
  const { isAuthorized } = await checkRegionAuthorization(appSession, regionSlug)
  if (!isAuthorized) return { status: 'unavailable' as const }

  const region = await getRegion({ slug: regionSlug })
  const table = mapFilterTablesForCategories(region.categories).find(
    (candidate) => candidate.table === tableId,
  )
  const keyIndex = table && mapFilterKeyIndex(mapFilterKeysOfTable(table))
  if (!table || !keyIndex?.has(key)) return { status: 'unavailable' as const }

  const conditions = mapFilterConditions(keyIndex, param).filter(
    (condition): condition is MapFilterTableCondition => condition.kind !== 'list',
  )
  const others = conditions.filter((condition) => condition.key !== key)
  const extent = Prisma.sql`ST_Transform(ST_MakeEnvelope(${bbox[0]}, ${bbox[1]}, ${bbox[2]}, ${bbox[3]}, 4326), 3857)`
  // The table name is a constant of the registry; tag names and values are parameters.
  const features = Prisma.sql`
    SELECT
      ${mapFilterSqlValue(key)} AS value,
      ${mapFilterSqlWhere(conditions)} AS matches,
      ${mapFilterSqlWhere(others)} AS matches_others
    FROM ${Prisma.raw(`public."${table.table}"`)}
    WHERE geom && ${extent}
  `

  const rows = await withStatementTimeout(
    STATEMENT_TIMEOUT_MS,
    (tx) => tx.$queryRaw`
      WITH features AS (${features}),
      totals AS (
        SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE matches) AS matching FROM features
      ),
      by_value AS (
        SELECT value, COUNT(*) AS count FROM features WHERE matches_others
        GROUP BY value ORDER BY count DESC LIMIT ${MAX_VALUES}
      )
      SELECT by_value.value, by_value.count, totals.total, totals.matching
      FROM totals LEFT JOIN by_value ON TRUE
    `,
  )
  if (!rows) return { status: 'timeout' as const }

  const parsed = z.array(rowSchema).parse(rows)
  return {
    status: 'ok' as const,
    total: parsed[0]?.total ?? 0,
    matching: parsed[0]?.matching ?? 0,
    values: Object.fromEntries(
      parsed.flatMap(({ value, count }) => (value === null ? [] : [[value, count ?? 0]])),
    ),
    /** More values than `MAX_VALUES`: a value that is not in `values` may still have features. */
    truncated: parsed.length >= MAX_VALUES,
  }
}
