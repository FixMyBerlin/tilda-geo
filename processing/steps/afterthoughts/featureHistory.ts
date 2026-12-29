import { $, sql } from 'bun'
import { NIGHTLY_FILTERED_FILE } from '../../constants/directories.const'
import featureHistoryIgnoredTags from '../../constants/featureHistoryIgnoredTags.gen'
import type { Topic } from '../../constants/topics.const'
import { logEnd, logStart } from '../../utils/logging'
import { params } from '../../utils/parameters'
import { filteredFilePath } from '../filter'
import { toIsoWindow } from '../metadata'
import { addDeletedBy, EDIT_DELAY } from './featureHistoryDeletedBy'
import { afterthoughtSkipped } from './types'

type FeatureHistoryDataset = {
  topic: Topic
  /** The objects of this run with the columns id, tags, meta, geom. */
  source: string
  /** When a new version starts, `now` is this run and `before` the last one. */
  isChanged: string
}

const FEATURE_HISTORY_DATASETS = {
  bikelanes: {
    topic: 'roads_bikelanes',
    source: `
      SELECT id, tags - '{${featureHistoryIgnoredTags.bikelanes.join(',')}}'::text[] AS tags, meta, geom
      FROM public.bikelanes`,
    isChanged: 'now.tags <> before.tags',
  },
  // Every edit of a school counts, also of tags that TILDA does not store (website, phone, …).
  schools: {
    topic: 'poiClassification',
    source: `
      SELECT id, tags, meta, geom
      FROM public."poiClassification"
      WHERE tags ->> 'formalEducation' IN ('school', 'college')`,
    isChanged: 'now.tags <> before.tags OR now.osm_updated_at <> before.osm_updated_at',
  },
} satisfies Record<string, FeatureHistoryDataset>

export type FeatureHistoryDatasetName = keyof typeof FEATURE_HISTORY_DATASETS

/** An object that moved less than this did not move. About 1 m, because EPSG:3857 stretches distances in Germany ~1.6x. */
const MOVE_TOLERANCE = 1.6

/** The valid versions are the last run, so no second copy of the source table is needed. */
const diffSql = (name: FeatureHistoryDatasetName) => `
  CREATE TEMP TABLE feature_history_diff ON COMMIT DROP AS
  WITH now AS (
    SELECT
      id,
      tags,
      geom,
      to_timestamp((meta ->> 'updated_at')::bigint) AS osm_updated_at,
      (meta ->> 'changeset_id')::bigint AS changeset_id,
      meta ->> 'updated_by' AS osm_user_name
    FROM (${FEATURE_HISTORY_DATASETS[name].source}) AS source
  ), before AS (
    SELECT * FROM history.features WHERE dataset = '${name}' AND valid_to IS NULL
  ), compared AS (
    SELECT
      COALESCE(now.id, before.id) AS id,
      CASE
        WHEN now.id IS NULL THEN 'deleted'
        WHEN before.id IS NULL THEN 'created'
        WHEN ${FEATURE_HISTORY_DATASETS[name].isChanged} THEN 'changed'
        WHEN NOT ST_OrderingEquals(now.geom, before.geom)
          AND ST_HausdorffDistance(now.geom, before.geom) > ${MOVE_TOLERANCE} THEN 'moved'
      END AS change,
      now.osm_updated_at,
      now.changeset_id,
      now.osm_user_name,
      now.tags,
      now.geom
    FROM now
    FULL JOIN before ON before.id = now.id
  )
  SELECT * FROM compared WHERE change IS NOT NULL`

/**
 * The tables of processing only have the name of the account, so we read its id from the OSM file.
 * @returns changeset id → user id
 */
async function readUserIds(ids: string[]) {
  // `way/4711/cycleway/left` → `w4711`
  const osmIds = new Set(ids.map((id) => id.replace(/^([nwr])[a-z]+\/(\d+).*$/, '$1$2')))
  if (osmIds.size === 0) return {}
  const input = new Response([...osmIds].join('\n'))
  // OPL has one object per line, e.g. `w4711 dV c23 i45 Thighway=cycleway …`
  const lines =
    await $`osmium getid --id-file=- --output-format=opl,add_metadata=changeset+uid ${filteredFilePath(NIGHTLY_FILTERED_FILE)} < ${input}`.text()
  return Object.fromEntries(
    [...lines.matchAll(/^\w+ dV c(\d+) i([1-9]\d*) /gm)].map(([, changesetId, userId]) => [
      changesetId,
      userId,
    ]),
  )
}

type FeatureHistoryRun = {
  osm_data_from: Date
  /** The last run that changed something, `null` in the first run. */
  previous: Date | null
}

async function writeFeatureHistory(name: FeatureHistoryDatasetName, run: FeatureHistoryRun) {
  const isFirstRun = run.previous === null
  // Processing can run the same OSM data again, e.g. after a deploy on staging. Then our own rules caused all differences.
  const hasNewOsmData = run.previous !== null && run.osm_data_from > run.previous

  return sql.begin(async (tx) => {
    await tx.unsafe(diffSql(name))
    const edited = await tx<
      { id: string }[]
    >`SELECT id FROM feature_history_diff WHERE change <> 'deleted'`
    const userIds = await readUserIds(edited.map(({ id }) => id))
    await tx`
      UPDATE history.features
      SET
        valid_to = ${run.osm_data_from},
        ended_by = CASE
          WHEN diff.change <> 'deleted' THEN 'changed'
          WHEN ${hasNewOsmData}::boolean THEN 'deleted'
          ELSE 'rules'
        END
      FROM feature_history_diff AS diff
      WHERE features.dataset = ${name} AND features.id = diff.id AND features.valid_to IS NULL
    `
    await tx`
      INSERT INTO history.features
        (dataset, id, valid_from, change, osm_edited, osm_updated_at, changeset_id, osm_user_id, osm_user_name, tags, geom)
      SELECT
        ${name},
        id,
        ${run.osm_data_from},
        CASE WHEN ${isFirstRun}::boolean THEN 'initial' ELSE change END,
        ${hasNewOsmData}::boolean
          AND COALESCE(osm_updated_at > ${run.previous}::timestamptz - ${EDIT_DELAY}::interval, FALSE),
        osm_updated_at,
        changeset_id,
        (${JSON.stringify(userIds)}::text::jsonb ->> changeset_id::text)::bigint,
        osm_user_name,
        tags,
        geom
      FROM feature_history_diff
      WHERE change <> 'deleted'
    `
    return tx<{ change: string; count: number }[]>`
      SELECT change, count(*)::int AS count FROM feature_history_diff GROUP BY change ORDER BY change
    `
  })
}

/**
 * Compares a dataset with the last run and stores only the differences in `history.features`.
 * docs/FeatureHistory.md explains what counts as a change and who reads the table.
 */
export async function updateFeatureHistory(
  name: FeatureHistoryDatasetName,
  processingId: number | null,
  ranTopics: Set<Topic>,
) {
  const logPrefix = `[Afterthoughts][Feature history ${name}]`
  const { topic } = FEATURE_HISTORY_DATASETS[name]

  if (!ranTopics.has(topic)) {
    console.log(`${logPrefix} ⏩ Skipping — ${topic} did not run this cycle.`)
    return afterthoughtSkipped('topic_skipped')
  }

  // Everything outside of the bbox would look deleted.
  if (params.processOnlyBbox) {
    console.log(`${logPrefix} ⏩ Skipping — PROCESS_ONLY_BBOX is set.`)
    return afterthoughtSkipped('partial_run')
  }

  if (!processingId) {
    console.error(`${logPrefix} ⏩ Skipping — no processingId available.`)
    return afterthoughtSkipped('failed')
  }

  const start = new Date()

  try {
    logStart(`Afterthoughts: Feature history ${name}`)

    // `meta.osm_data_from` is a TIMESTAMP in UTC.
    const [run] = await sql<{ osm_data_from: Date | null; previous: Date | null }[]>`
      SELECT
        osm_data_from AT TIME ZONE 'UTC' AS osm_data_from,
        (SELECT max(GREATEST(valid_from, valid_to)) FROM history.features WHERE dataset = ${name}) AS previous
      FROM public.meta
      WHERE id = ${processingId}
    `
    if (!run?.osm_data_from) {
      console.warn(`${logPrefix} WARN: osm_data_from missing on meta row — skipping.`)
      return afterthoughtSkipped('failed')
    }
    if (run.previous && run.osm_data_from < run.previous) {
      console.warn(`${logPrefix} WARN: OSM data is older than in the last run — skipping.`)
      return afterthoughtSkipped('older_osm_data')
    }

    const changes = await writeFeatureHistory(name, {
      osm_data_from: run.osm_data_from,
      previous: run.previous,
    })
    console.log(logPrefix, JSON.stringify({ ...run, changes }))
    try {
      console.log(logPrefix, `Looked up ${await addDeletedBy(name)} deletions in the OSM API`)
    } catch (error) {
      console.warn(`${logPrefix} WARN: OSM API failed — the next run asks again.`, error)
    }
    // The API needs less than a second for a month with fresh statistics, and more than 25 seconds without.
    await sql`ANALYZE history.features`
    logEnd(`Afterthoughts: Feature history ${name}`)
    return toIsoWindow(start, new Date())
  } catch (error) {
    console.warn(`${logPrefix} WARN: failed — continuing.`, error)
    return afterthoughtSkipped('failed')
  }
}
