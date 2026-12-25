import { geoDataClient } from '@/server/prisma-client.server'

export const featureHistoryDatasets = ['bikelanes', 'schools'] as const
type FeatureHistoryDataset = (typeof featureHistoryDatasets)[number]

type ChangesetRow = {
  changeset_id: string
  user_id: number | null
  user_name: string | null
  ids: string[]
}

/**
 * What was created, changed and deleted in OSM in a month (UTC), without objects that only moved.
 * docs/FeatureHistory.md describes the response for the projects that use it.
 */
export async function getFeatureHistoryChanges(dataset: FeatureHistoryDataset, month: string) {
  const monthStart = new Date(`${month}-01T00:00:00Z`)
  const monthEnd = new Date(monthStart)
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1)

  const [runs, changesets] = await Promise.all([
    geoDataClient.$queryRaw<{ first: Date | null; last: Date | null }[]>`
      SELECT
        min(date) AS first,
        -- Without the runs whose deletions still wait for the OSM API.
        max(date) FILTER (WHERE date < COALESCE(waiting.since, 'infinity')) AS last
      FROM history.features
      CROSS JOIN LATERAL (VALUES (valid_from), (valid_to)) AS run(date)
      CROSS JOIN (
        SELECT min(valid_to) AS since
        FROM history.features
        WHERE dataset = ${dataset} AND ended_by = 'deleted' AND deleted_at IS NULL
      ) AS waiting
      WHERE dataset = ${dataset}
    `,
    geoDataClient.$queryRaw<ChangesetRow[]>`
      WITH edits AS (
        SELECT id, osm_updated_at AS edited_at, changeset_id, osm_user_id AS user_id, osm_user_name AS user_name
        FROM history.features
        WHERE dataset = ${dataset} AND osm_edited AND change IN ('created', 'changed')
        UNION ALL
        SELECT id, deleted_at, deleted_changeset_id, deleted_osm_user_id, deleted_osm_user_name
        FROM history.features
        WHERE dataset = ${dataset} AND ended_by = 'deleted'
      )
      SELECT
        changeset_id::text,
        max(user_id)::int AS user_id,
        max(user_name) AS user_name,
        array_agg(DISTINCT id ORDER BY id) AS ids
      FROM edits
      WHERE edited_at >= ${monthStart} AND edited_at < ${monthEnd} AND changeset_id IS NOT NULL
      GROUP BY changeset_id
      ORDER BY max(edited_at)
    `,
  ])

  return {
    month,
    recordedFrom: runs[0]?.first ?? null,
    recordedUntil: runs[0]?.last ?? null,
    // Sorted by time, so an account that was renamed gets its latest name.
    users: Object.fromEntries(
      changesets.flatMap((row) => (row.user_id ? [[row.user_id, row.user_name]] : [])),
    ),
    changesets: Object.fromEntries(
      changesets.map((row) => [row.changeset_id, { userId: row.user_id, ids: row.ids }]),
    ),
  }
}
