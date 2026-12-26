import { geoDataClient } from '@/server/prisma-client.server'

export const featureHistoryDatasets = ['bikelanes', 'schools'] as const
type FeatureHistoryDataset = (typeof featureHistoryDatasets)[number]

/**
 * When the same person deleted one object and created another next to it, the object was redrawn.
 * The middle of one has to be within this distance of the other, so a new way that only touches the end of the old one does not match, unless one of them is very short.
 * About 15 m and 100 m, because EPSG:3857 stretches distances in Germany ~1.6x.
 */
const REDRAWN_WITHIN = { bikelanes: 24, schools: 160 } satisfies Record<
  FeatureHistoryDataset,
  number
>

type ChangesetRow = {
  changeset_id: string
  user_id: number | null
  user_name: string | null
  ids: string[]
  created: number
  redrawn: number
  changed: number
  deleted: number
  changed_tags: Record<string, number>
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
      WITH started AS (
        SELECT id, valid_from, change, osm_updated_at AS edited_at, changeset_id, osm_user_id AS user_id, osm_user_name AS user_name, tags, geom,
          CASE GeometryType(geom) WHEN 'LINESTRING' THEN ST_LineInterpolatePoint(geom, 0.5) ELSE ST_Centroid(geom) END AS middle
        FROM history.features
        WHERE dataset = ${dataset} AND osm_edited AND change IN ('created', 'changed')
          AND osm_updated_at >= ${monthStart} AND osm_updated_at < ${monthEnd}
      ), deleted AS (
        SELECT id, valid_to, deleted_at AS edited_at, deleted_changeset_id AS changeset_id, deleted_osm_user_id AS user_id, deleted_osm_user_name AS user_name, geom,
          CASE GeometryType(geom) WHEN 'LINESTRING' THEN ST_LineInterpolatePoint(geom, 0.5) ELSE ST_Centroid(geom) END AS middle
        FROM history.features
        WHERE dataset = ${dataset} AND ended_by = 'deleted'
          AND deleted_at >= ${monthStart} AND deleted_at < ${monthEnd}
      ), redrawn AS (
        SELECT started.id AS new_id, deleted.id AS old_id, deleted.valid_to AS run
        FROM started
        JOIN deleted ON started.change = 'created'
          AND started.valid_from = deleted.valid_to
          AND started.user_id = deleted.user_id
          AND (
            ST_DWithin(started.middle, deleted.geom, ${REDRAWN_WITHIN[dataset]}::float8)
            OR ST_DWithin(deleted.middle, started.geom, ${REDRAWN_WITHIN[dataset]}::float8)
          )
      ), versions AS (
        SELECT
          id, edited_at, changeset_id, user_id, user_name,
          CASE WHEN (id, valid_from) IN (SELECT new_id, run FROM redrawn) THEN 'redrawn' ELSE change END AS kind
        FROM started
        UNION ALL
        SELECT id, edited_at, changeset_id, user_id, user_name, 'deleted'
        FROM deleted
        WHERE (id, valid_to) NOT IN (SELECT old_id, run FROM redrawn)
      ), edits AS (
        -- Two versions of an object can have the same changeset. \`changed\` then loses, otherwise the latest wins.
        SELECT DISTINCT ON (changeset_id, id) *
        FROM versions
        WHERE changeset_id IS NOT NULL
        ORDER BY changeset_id, id, kind = 'changed', edited_at DESC
      ), changed_tags AS (
        SELECT changeset_id, jsonb_object_agg(tag, objects) AS tags
        FROM (
          -- \`surface_source\` and \`surface_confidence\` belong to \`surface\`.
          SELECT started.changeset_id, regexp_replace(key, '_(source|confidence)$', '') AS tag, count(DISTINCT started.id)::int AS objects
          FROM edits
          JOIN started ON started.changeset_id = edits.changeset_id AND started.id = edits.id
          JOIN history.features AS before
            ON before.dataset = ${dataset} AND before.id = started.id AND before.valid_to = started.valid_from AND before.valid_from < started.valid_from
          CROSS JOIN LATERAL (SELECT jsonb_object_keys(before.tags || started.tags) AS key) AS keys
          WHERE edits.kind = 'changed' AND started.change = 'changed' AND before.tags -> key IS DISTINCT FROM started.tags -> key
          GROUP BY started.changeset_id, tag
        ) AS counted
        GROUP BY changeset_id
      )
      SELECT
        changeset_id::text,
        max(user_id)::int AS user_id,
        max(user_name) AS user_name,
        array_agg(id ORDER BY id) AS ids,
        count(*) FILTER (WHERE kind = 'created')::int AS created,
        count(*) FILTER (WHERE kind = 'redrawn')::int AS redrawn,
        count(*) FILTER (WHERE kind = 'changed')::int AS changed,
        count(*) FILTER (WHERE kind = 'deleted')::int AS deleted,
        COALESCE(changed_tags.tags, '{}') AS changed_tags
      FROM edits
      LEFT JOIN changed_tags USING (changeset_id)
      GROUP BY changeset_id, changed_tags.tags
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
      changesets.map((row) => [
        row.changeset_id,
        {
          userId: row.user_id,
          ids: row.ids,
          created: row.created,
          redrawn: row.redrawn,
          changed: row.changed,
          deleted: row.deleted,
          changedTags: row.changed_tags,
        },
      ]),
    ),
  }
}
