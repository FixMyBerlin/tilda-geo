import type { TodoId } from '@/data/processingTypes/todoId.generated.const'
import type { MaprouletteTagFixId } from '@/data/radinfra-de/tagFix/maprouletteTagFixIds.const'
import { tagFixTaskFeatures } from '@/data/radinfra-de/tagFix/tagFixTaskFeatures'
import { trafficSignSetTags } from '@/data/radinfra-de/tagFix/trafficSignTagFix'
import { geoDataClient } from '@/server/prisma-client.server'

type RawTagsByTodoId = Map<string, Record<string, string>>

type TagFixRule = {
  /** The todo whose ways the rule checks */
  todoId: TodoId
  /** Raw OSM tags per `todos_lines.id`, from an internal processing table */
  loadRawTags: () => Promise<RawTagsByTodoId>
  /** The tags to set; tags without a safe suggestion are left out */
  setTags: (rawTags: Record<string, string>) => Record<string, string>
}

const tagFixRules = {
  traffic_sign: {
    todoId: 'malformed_traffic_sign',
    // Written by processing `roads_bikelanes`, see `bikelanes/raw_traffic_signs.lua`
    loadRawTags: async () => {
      const rows = await geoDataClient.$queryRaw<{ id: string; tags: Record<string, string> }[]>`
        SELECT id, tags FROM public."_todos_lines_traffic_sign_raw"`
      return new Map(rows.map((row) => [row.id, row.tags]))
    },
    setTags: trafficSignSetTags,
  },
} satisfies Record<MaprouletteTagFixId, TagFixRule>

export const tagFixTodoId = (tagFixId: MaprouletteTagFixId) => tagFixRules[tagFixId].todoId

/** The tasks of a tag fix challenge, see `tagFixTaskFeatures` */
export const loadTagFixTaskFeatures = async <
  T extends Parameters<typeof tagFixTaskFeatures>[0][number],
>(
  tagFixId: MaprouletteTagFixId,
  features: T[],
) => {
  const rule: TagFixRule = tagFixRules[tagFixId]
  return tagFixTaskFeatures(features, await rule.loadRawTags(), rule.setTags)
}
