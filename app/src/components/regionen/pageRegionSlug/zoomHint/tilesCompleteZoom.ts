import { z } from 'zod'

const count = z.number().optional()

/**
 * Share of all objects from which merged small areas count as left out. Areas that a tile border
 * cuts into slivers are counted too, so a few are there in files that show every object.
 */
const MERGED_AREAS_SHARE = 0.1

/** `strategies` of the PMTiles metadata: what the tile builder left out, one entry per zoom from 0. */
const MetadataSchema = z.object({
  strategies: z.array(
    z.object({
      dropped_by_rate: count,
      dropped_by_gamma: count,
      dropped_as_needed: count,
      coalesced_as_needed: count,
      /** Small areas that became one placeholder without their own properties. */
      tiny_polygons: count,
    }),
  ),
  tilestats: z.object({ layers: z.array(z.object({ count: z.number() })) }).optional(),
})

/**
 * The zoom from which the tiles have every object: 0 when none is ever left out, `Infinity` when
 * some are missing at the highest zoom too. `undefined` when the file does not say.
 */
export const tilesCompleteZoom = (metadata: unknown, maxZoom: number) => {
  const parsed = MetadataSchema.safeParse(metadata)
  if (!parsed.success) return undefined
  const { strategies, tilestats } = parsed.data
  const total = tilestats?.layers.reduce((sum, layer) => sum + layer.count, 0)
  const lastIncomplete = strategies
    .map(
      ({ tiny_polygons: mergedAreas = 0, ...leftOut }) =>
        Object.values(leftOut).some((objects) => objects !== undefined && objects > 0) ||
        (total !== undefined && mergedAreas > total * MERGED_AREAS_SHARE),
    )
    .lastIndexOf(true)
  return lastIncomplete >= maxZoom ? Number.POSITIVE_INFINITY : lastIncomplete + 1
}
