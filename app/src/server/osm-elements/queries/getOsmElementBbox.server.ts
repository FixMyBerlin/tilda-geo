import { z } from 'zod'
import { interactivityConfiguration } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/generalization/interacitvityConfiguartion'
import { Prisma } from '@/prisma/generated/client'
import { geoDataClient } from '@/server/prisma-client.server'

export const OsmElementSchema = z.object({
  osmType: z.enum(['node', 'way', 'relation']),
  osmId: z.number().int().positive(),
})

/** Bounding box of an OSM element, or `null` when the map tables with an index on `id` do not hold it. */
export async function getOsmElementBbox({ osmType, osmId }: z.infer<typeof OsmElementSchema>) {
  // Only tables with an index on `id`, so the lookup stays fast. This also skips tables that this
  // instance has not processed yet.
  const tables = await geoDataClient.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = ANY(${Object.keys(interactivityConfiguration)})
      AND indexdef LIKE 'CREATE UNIQUE INDEX % (id)'
  `
  if (!tables.length) return null

  const id = `${osmType}/${osmId}`
  const matches = tables.map(
    ({ name }) => Prisma.sql`SELECT geom FROM ${Prisma.raw(`public."${name}"`)} WHERE id = ${id}`,
  )
  const rows = await geoDataClient.$queryRaw<{ bbox: [number, number, number, number] }[]>`
    SELECT ARRAY[ST_XMin(extent), ST_YMin(extent), ST_XMax(extent), ST_YMax(extent)] AS bbox
    FROM (
      SELECT ST_Extent(ST_Transform(geom, 4326)) AS extent
      FROM (${Prisma.join(matches, ' UNION ALL ')}) AS matches
    ) AS total
    WHERE extent IS NOT NULL
  `
  return rows[0]?.bbox ?? null
}
