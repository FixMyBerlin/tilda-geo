import type { Feature, LineString } from 'geojson'
import { osmTypeIdString } from '@/components/regionen/pageRegionSlug/SidebarInspector/Tools/osmUrls/osmUrls'
import { formatDateTimeBerlin } from '@/components/shared/date/formatDateBerlin'
import type { TodoId } from '@/data/processingTypes/todoId.generated.const'
import { buildTaskInstructions } from '@/data/radinfra-de/utils/buildTaskInstructions'
import { getProcessingMeta } from '@/server/api/util/getProcessingMeta.server'
import { geoDataClient } from '@/server/prisma-client.server'

// MapRoulette gets slow with very large challenges; the longest ways come first.
const MAX_TASKS = 40_000

// Our todo priorities as MapRoulette task priorities. Without them MapRoulette treats all tasks the same.
const MAPROULETTE_PRIORITY: Partial<Record<string, 'high' | 'medium' | 'low'>> = {
  '1': 'high',
  '2': 'medium',
  '3': 'low',
}

type TaskProperties = {
  'mr:priority'?: 'high' | 'medium' | 'low'
  priority: string
  osmIdentifier: string
  data_updated_at: string
  task_markdown: string
  blank: string
}

/**
 * One MapRoulette task per todo line of the campaign, as GeoJSON Features with the OSM id as feature id.
 * The properties fill the placeholders of the challenge instruction on MapRoulette (`{{task_markdown}}` …).
 * `todoId` selects the lines; it is the campaign id unless the campaign is a tag fix campaign.
 */
export async function campaignTaskFeatures(campaignId: string, todoId: TodoId) {
  const osmDataFrom = (await getProcessingMeta())?.osm_data_from ?? null
  const dataUpdatedAt = osmDataFrom ? formatDateTimeBerlin(osmDataFrom) : 'Unknown'

  const rows = await geoDataClient.$queryRaw<
    {
      osm_type: string
      osm_id: string
      id: string
      priority: string
      kind: string
      geometry: LineString
    }[]
  >`
    SELECT osm_type, osm_id, id, priority, kind, ST_AsGeoJSON(geom, 6)::jsonb AS geometry
    FROM (
      SELECT
        todos_lines.osm_type as osm_type,
        todos_lines.osm_id as osm_id,
        todos_lines.id as id,
        todos_lines.tags->>${todoId} as priority,
        todos_lines.meta->'category' AS kind,
        todos_lines.length as length,
        ST_SnapToGrid(
          ST_Transform(
            -- Simplify before the transform: the tolerance is in the units of geom (EPSG:3857, about meters); in EPSG:4326 0.75 degrees would reduce most ways to their two ends
            ST_SimplifyPreserveTopology(todos_lines.geom, 0.75),
            4326
          ),
          -- The precision of the GeoJSON below
          0.000001
        ) AS geom
      FROM public.todos_lines as todos_lines
      WHERE todos_lines.tags ? ${todoId}
      ORDER BY todos_lines.length DESC
      LIMIT ${MAX_TASKS}
    ) AS lines
    -- MapRoulette rejects the whole upload for one line with less than two distinct points, e.g. a way of 2 cm
    WHERE ST_NPoints(ST_RemoveRepeatedPoints(geom)) >= 2
    ORDER BY length DESC;
  `

  const ids = new Set<string>()
  return rows.map(({ osm_type, osm_id, id, priority, kind, geometry }) => {
    // MapRoulette matches tasks by feature id
    if (ids.has(id)) throw new Error(`Duplicate task id "${id}" in campaign ${campaignId}`)
    ids.add(id)

    const osmIdentifier = osmTypeIdString(osm_type, osm_id)
    let markdown: string | undefined
    try {
      markdown = buildTaskInstructions({
        projectKey: campaignId,
        osmTypeIdString: osmIdentifier,
        kind,
        geometry,
      })
    } catch (error) {
      console.error('[campaignTaskFeatures] buildTaskInstructions failed', campaignId, id, error)
    }

    return {
      type: 'Feature',
      id,
      geometry,
      properties: {
        ...(MAPROULETTE_PRIORITY[priority]
          ? { 'mr:priority': MAPROULETTE_PRIORITY[priority] }
          : {}),
        priority,
        osmIdentifier,
        data_updated_at: dataUpdatedAt,
        task_markdown: (markdown || 'TASK DESCRIPTION MISSING').replaceAll('\n', ' \n'),
        blank: '',
      },
    } satisfies Feature<LineString, TaskProperties>
  })
}

/** NDJSON for `PUT /api/v3/challenges/{id}/tasks`: one Feature per line */
export function toNdjson(features: Feature[]) {
  return features.map((feature) => JSON.stringify(feature)).join('\n')
}
