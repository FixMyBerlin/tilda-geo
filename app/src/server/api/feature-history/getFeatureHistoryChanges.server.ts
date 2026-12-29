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

/**
 * A piece of a split way lies on the old line of the way. This is how far it can be off, because an edit can also move the line a bit.
 * About 1 m, the same distance from which processing sees an object as moved.
 */
const SAME_LINE_WITHIN = 1.6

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
      WITH edited AS (
        SELECT now.id, now.valid_from, now.change, now.osm_updated_at AS edited_at, now.changeset_id, now.osm_user_id AS user_id, now.osm_user_name AS user_name,
          now.tags, now.geom, before.tags AS before_tags, before.geom AS before_geom
        FROM history.features AS now
        -- \`valid_from\` differs, because a version that began and ended on the same OSM data would match itself.
        LEFT JOIN history.features AS before
          ON before.dataset = now.dataset AND before.id = now.id AND before.valid_to = now.valid_from AND before.valid_from < now.valid_from
        WHERE now.dataset = ${dataset} AND now.osm_edited
          AND now.osm_updated_at >= ${monthStart} AND now.osm_updated_at < ${monthEnd}
      ), reshaped AS MATERIALIZED (
        -- Lines with a new shape, so a piece can be split off. Materialized, so each buffer is computed only once.
        SELECT valid_from AS run, regexp_replace(id, '[0-9]+', '') AS part, user_id, before_tags,
          ST_Buffer(geom, ${SAME_LINE_WITHIN}::float8) AS area,
          ST_Buffer(before_geom, ${SAME_LINE_WITHIN}::float8) AS before_area
        FROM edited
        WHERE GeometryType(geom) = 'LINESTRING' AND NOT ST_OrderingEquals(geom, before_geom)
      ), split AS (
        -- New pieces on a line that a way of the same part (e.g. \`/cycleway/left\`) gave up, by the same person in the same run.
        SELECT DISTINCT ON (piece.id, run) piece.id, run, way.before_tags
        FROM edited AS piece
        JOIN reshaped AS way ON piece.change = 'created'
          AND way.run = piece.valid_from
          AND way.user_id = piece.user_id
          AND way.part = regexp_replace(piece.id, '[0-9]+', '')
          AND ST_CoveredBy(piece.geom, way.before_area)
          AND NOT ST_CoveredBy(piece.geom, way.area)
        ORDER BY piece.id, run, way.before_tags = piece.tags DESC
      ), started AS (
        -- A piece of a split way is compared with the way that it was part of. Without a difference it does not count.
        SELECT edited.id, valid_from, edited_at, changeset_id, user_id, user_name, tags, geom,
          CASE WHEN split.id IS NULL THEN change ELSE 'changed' END AS change,
          COALESCE(split.before_tags, edited.before_tags) AS before_tags,
          CASE GeometryType(geom) WHEN 'LINESTRING' THEN ST_LineInterpolatePoint(geom, 0.5) ELSE ST_Centroid(geom) END AS middle,
          -- For a fast first check in \`redrawn\`.
          ST_Expand(geom, ${REDRAWN_WITHIN[dataset]}::float8) AS nearby
        FROM edited
        LEFT JOIN split ON split.id = edited.id AND split.run = edited.valid_from
        WHERE change <> 'moved' AND split.before_tags IS DISTINCT FROM tags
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
          AND deleted.geom && started.nearby
          AND (
            ST_DWithin(started.middle, deleted.geom, ${REDRAWN_WITHIN[dataset]}::float8)
            OR ST_DWithin(deleted.middle, started.geom, ${REDRAWN_WITHIN[dataset]}::float8)
          )
      ), versions AS (
        SELECT
          id, edited_at, changeset_id, user_id, user_name, before_tags, tags,
          CASE WHEN (id, valid_from) IN (SELECT new_id, run FROM redrawn) THEN 'redrawn' ELSE change END AS kind
        FROM started
        UNION ALL
        SELECT id, edited_at, changeset_id, user_id, user_name, NULL, NULL, 'deleted'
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
          SELECT changeset_id, regexp_replace(key, '_(source|confidence)$', '') AS tag, count(DISTINCT id)::int AS objects
          FROM edits
          JOIN versions USING (changeset_id, id)
          CROSS JOIN LATERAL (SELECT jsonb_object_keys(versions.before_tags || versions.tags) AS key) AS keys
          WHERE edits.kind = 'changed' AND versions.before_tags -> key IS DISTINCT FROM versions.tags -> key
          GROUP BY changeset_id, tag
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
