import { z } from 'zod'
import { campaigns } from '@/data/radinfra-de/campaigns'
import { Prisma } from '@/prisma/generated/client'
import { geoDataClient } from '@/server/prisma-client.server'

export const AnimationSearchSchema = z
  .object({
    dataset: z.enum(['bikelanes', 'todos']),
    /** OSM relation id of an administrative boundary */
    relation: z.coerce.number().int().positive().optional(),
    /** `lng,lat,radius`, radius in meters */
    circle: z
      .string()
      .transform((value) => value.split(',').map(Number.parseFloat))
      .pipe(
        z.tuple([
          z.number().min(-180).max(180),
          z.number().min(-85).max(85),
          z.number().min(100).max(50_000),
        ]),
      )
      .optional(),
  })
  .refine(({ relation, circle }) => (relation === undefined) !== (circle === undefined), {
    message: 'Pass either `relation` or `circle`',
  })
type AnimationSearch = z.infer<typeof AnimationSearchSchema>

type AnimationData = {
  /** `null` for a circle */
  name: string | null
  boundary: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown[] }
  categories: { id: string; amount: number; lines: [lng: number, lat: number][][] }[]
}

/**
 * Not cut, because that takes three times as long for a country. The data ends at the border, except
 * for ways in a narrow strip behind it, so the amounts can be slightly higher than the sum of the states.
 */
const GERMANY = 51477
/** More make the animation slow and no longer look like single lines. */
const MAX_LINES = 16_000

const areaQuery = ({ relation, circle }: AnimationSearch) => {
  if (!circle) {
    return Prisma.sql`
      SELECT tags ->> 'name' AS name, geom
      FROM public.boundaries
      WHERE id = ${`relation/${relation}`} AND ((tags ->> 'admin_level')::int >= 4 OR osm_id = ${GERMANY})`
  }
  const [lng, lat, radius] = circle
  return Prisma.sql`
    SELECT
      NULL AS name,
      ST_Transform(
        ST_Buffer(ST_Point(${lng}, ${lat}, 4326)::geography, ${radius}, 'quad_segs=45')::geometry,
        3857
      ) AS geom`
}

const featuresQuery = {
  // Meters per direction of travel, the same rule as the statistics (aggregate_lengths.sql). Read
  // from the table, because `tilda_measure_bikelanes` copies the tags of every line: 30x slower.
  bikelanes: Prisma.sql`
    SELECT
      tags ->> 'category' AS category,
      (tags ->> 'length')::float * tilda_measure_directions(tags) AS amount,
      geom
    FROM public.bikelanes`,
  // One per line and campaign
  todos: Prisma.sql`
    SELECT campaign.id AS category, 1::float AS amount, geom
    FROM public.todos_lines
    JOIN unnest(${campaigns.map(({ id }) => id)}::text[]) AS campaign (id) ON tags ? campaign.id`,
}

const wholeAmount = Prisma.sql`amount`
const amountQuery = {
  bikelanes: Prisma.sql`amount * tilda_measure_share(area.geom, features.geom)`,
  // A line that crosses the boundary is a whole task.
  todos: wholeAmount,
}

const cutGeometry = Prisma.sql`
  CASE
    -- Most lines are completely inside, and this test is much faster than cutting them.
    WHEN ST_Covers(area.geom, features.geom) THEN features.geom
    -- A line that only touches the area leaves a point, which is no line to draw.
    ELSE ST_CollectionExtract(ST_Intersection(area.geom, features.geom), 2)
  END`

/**
 * What the animation on radinfra.de/animation draws: per category the amount inside the area, and
 * its lines as a rough picture. The amounts are exact (Germany: see above). The lines are only as
 * good as a small map needs them: moved to a grid of a thousandth of the area, joined, the longest
 * ones, no tags.
 */
export async function getAnimationData(search: AnimationSearch) {
  const { dataset } = search
  const isGermany = search.relation === GERMANY
  const [data] = await geoDataClient.$queryRaw<AnimationData[]>`
    WITH
    area AS MATERIALIZED (
      SELECT
        *,
        -- EPSG:3857 units; 10 are about 6 m in Germany, small circles do not get finer than that.
        GREATEST(ST_XMax(geom) - ST_XMin(geom), ST_YMax(geom) - ST_YMin(geom), 10000) / 1000 AS grid
      FROM (${areaQuery(search)}) AS selected
    ),
    features AS (${featuresQuery[dataset]}),
    -- Materialized, so the sort by category below moves the few grid points and not the full lines.
    inside AS MATERIALIZED (
      SELECT
        category,
        ${isGermany ? wholeAmount : amountQuery[dataset]} AS amount,
        -- Empty when the line is shorter than the grid
        ST_SnapToGrid(${isGermany ? Prisma.sql`features.geom` : cutGeometry}, grid) AS geom
      FROM area
      JOIN features ON ${isGermany ? Prisma.sql`true` : Prisma.sql`ST_Intersects(area.geom, features.geom)`}
    ),
    categories AS (
      SELECT category, SUM(amount) AS amount, SUM(amount) / NULLIF(SUM(SUM(amount)) OVER (), 0) AS share
      FROM inside
      GROUP BY category
    ),
    lines AS (
      SELECT
        category,
        line.geom,
        ROW_NUMBER() OVER (PARTITION BY category ORDER BY ST_Length(line.geom) DESC) AS rank
      FROM (
        -- Both sides of a street are often the same line on the grid, in either direction (ST_Normalize).
        -- ST_LineMerge skips the lines that the border cut into a MultiLineString, unless they are extracted.
        SELECT category, ST_LineMerge(ST_CollectionExtract(ST_Collect(DISTINCT ST_Normalize(geom)), 2)) AS geom
        FROM inside
        GROUP BY category
      ) AS merged
      CROSS JOIN LATERAL ST_Dump(merged.geom) AS line
    ),
    pictures AS (
      SELECT
        category,
        json_agg(ST_AsGeoJSON(ST_Transform(simplified.geom, 4326), 5)::json -> 'coordinates') AS lines
      FROM lines
      JOIN categories USING (category)
      CROSS JOIN area
      CROSS JOIN LATERAL ST_Simplify(lines.geom, grid) AS simplified (geom)
      -- A small category keeps some lines, too. A tiny loop has no line left (NULL).
      WHERE rank <= 20 + ${MAX_LINES} * share AND simplified.geom IS NOT NULL
      GROUP BY category
    )
    SELECT
      area.name,
      ST_AsGeoJSON(ST_Transform(ST_SimplifyPreserveTopology(area.geom, grid), 4326), 5)::json AS boundary,
      (
        SELECT COALESCE(json_agg(json_build_object(
          'id', category,
          'amount', ROUND(amount),
          'lines', COALESCE(lines, '[]')
        )), '[]')
        FROM categories
        LEFT JOIN pictures USING (category)
      ) AS categories
    FROM area
  `
  return data
}
