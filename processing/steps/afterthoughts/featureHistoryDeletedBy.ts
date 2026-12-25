import { sql } from 'bun'
import type { FeatureHistoryDatasetName } from './featureHistory'

type OsmElement = {
  id: number
  timestamp: string
  changeset: number
  /** Missing for the few anonymous accounts of the early years. */
  uid?: number
  user?: string
}

/** An edit can reach the OSM data a little after its own timestamp, so we look this much further back. */
export const EDIT_DELAY = '10 minutes'

/** The URL gets too long with more ids. */
const IDS_PER_REQUEST = 500

async function fetchOsmElements(path: string) {
  const response = await fetch(`https://api.openstreetmap.org/api/0.6/${path}`, {
    headers: { 'User-Agent': 'osm-history-lookup/1.0' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`OSM API ${response.status} for ${path.slice(0, 80)}`)
  const { elements } = (await response.json()) as { elements: OsmElement[] }
  return elements
}

/**
 * Asks the OSM API who deleted objects, because the OSM data only contains what is left.
 * Without an edit between the two runs our own rules removed the object, `ended_by` is then `rules`.
 * A row without an answer stays open and the next run asks again.
 */
export async function addDeletedBy(name: FeatureHistoryDatasetName) {
  let count = 0

  for (const osmType of ['node', 'way', 'relation']) {
    // `dates` are the runs that changed something, see docs/FeatureHistory.md.
    const open = await sql<{ id: string; osm_id: string; after: Date; until: Date }[]>`
      WITH dates AS (
        SELECT valid_from AS date FROM history.features WHERE dataset = ${name}
        UNION
        SELECT valid_to FROM history.features WHERE dataset = ${name} AND valid_to IS NOT NULL
      ), runs AS (
        SELECT lag(date) OVER (ORDER BY date) - ${EDIT_DELAY}::interval AS after, date AS until
        FROM dates
      )
      SELECT id, split_part(id, '/', 2) AS osm_id, after, until
      FROM history.features
      JOIN runs ON until = valid_to
      WHERE dataset = ${name} AND ended_by = 'deleted' AND deleted_at IS NULL AND split_part(id, '/', 1) = ${osmType}
    `
    const osmIds = [...new Set(open.map((row) => row.osm_id))]

    for (let start = 0; start < osmIds.length; start += IDS_PER_REQUEST) {
      const batch = osmIds.slice(start, start + IDS_PER_REQUEST)
      const elements = await fetchOsmElements(`${osmType}s.json?${osmType}s=${batch.join(',')}`)
      const latest = new Map(elements.map((element) => [String(element.id), element]))

      const answers = []
      for (const { id, osm_id, after, until } of open.filter((row) => batch.includes(row.osm_id))) {
        let edit = latest.get(osm_id)
        if (edit && new Date(edit.timestamp) > until) {
          // Somebody edited it again after the OSM data of our run.
          const history = await fetchOsmElements(`${osmType}/${osm_id}/history.json`)
          edit = history.findLast((version) => new Date(version.timestamp) <= until)
        }
        const isEdited = edit !== undefined && new Date(edit.timestamp) > after
        answers.push({
          id,
          valid_to: until,
          ...(isEdited && {
            deleted_at: edit?.timestamp,
            changeset_id: edit?.changeset,
            user_id: edit?.uid,
            user_name: edit?.user,
          }),
        })
      }

      await sql`
        UPDATE history.features
        SET
          ended_by = CASE WHEN answers.deleted_at IS NULL THEN 'rules' ELSE 'deleted' END,
          deleted_at = answers.deleted_at,
          deleted_changeset_id = answers.changeset_id,
          deleted_osm_user_id = answers.user_id,
          deleted_osm_user_name = answers.user_name
        FROM jsonb_to_recordset(${JSON.stringify(answers)}::text::jsonb) AS answers(
          id text, valid_to timestamptz, deleted_at timestamptz, changeset_id bigint, user_id bigint, user_name text
        )
        WHERE features.dataset = ${name} AND features.id = answers.id AND features.valid_to = answers.valid_to
          AND features.ended_by = 'deleted'
      `
      count += answers.length
    }
  }

  return count
}
