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
const MAPROULETTE_PRIORITY = { prio1: 'high', prio2: 'medium', prio3: 'low' } as const

type TaskProperties = {
  'mr:priority'?: (typeof MAPROULETTE_PRIORITY)[keyof typeof MAPROULETTE_PRIORITY]
  priority: string
  osmIdentifier: string
  data_updated_at: string
  task_markdown: string
  blank: string
}

/**
 * One MapRoulette task per todo line of the campaign, as GeoJSON Features with the OSM id as feature id.
 * The properties fill the placeholders of the challenge instruction on MapRoulette (`{{task_markdown}}` …).
 */
export async function campaignTaskFeatures(campaignId: TodoId) {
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
    SELECT
      todos_lines.osm_type as osm_type,
      todos_lines.osm_id as osm_id,
      todos_lines.id as id,
      todos_lines.tags->>${campaignId} as priority,
      todos_lines.meta->'category' AS kind,
      ST_AsGeoJSON(
        ST_Transform(
          -- Simplify before the transform: the tolerance is in the units of geom (EPSG:3857, about meters); in EPSG:4326 0.75 degrees would reduce most ways to their two ends
          ST_SimplifyPreserveTopology(todos_lines.geom, 0.75),
          4326
        ),
        6
      )::jsonb AS geometry
    FROM public.todos_lines as todos_lines
    WHERE todos_lines.tags ? ${campaignId}
    ORDER BY todos_lines.length DESC
    LIMIT ${MAX_TASKS};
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
        ...(priority in MAPROULETTE_PRIORITY
          ? { 'mr:priority': MAPROULETTE_PRIORITY[priority as keyof typeof MAPROULETTE_PRIORITY] }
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
