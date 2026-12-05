-- WHAT IT DOES:
-- Zone areas (kind `zone`) and gaps (kind `gap`) of the traffic sign zones, from the road network that the
-- nightly topic `trafficSigns` leaves behind.
-- * Blocks: every face of the road network. The network is polygonized per federal state (admin level 4),
--   a face belongs to the state that holds its point on surface, so one polygonize never covers all of Germany.
-- * A block belongs wholly to a zone when the zone segments on its border reach 90 % of its perimeter. A block
--   with 10 % to 90 % zone border gives only the part that is closer to the zone streets than to its other
--   streets (Voronoi cells of points every 10 m along its border), so the area ends in the middle of the block.
-- * Every zone segment also gets a 15 m band. Touching parts of one zone merge into one area.
-- * Roads that are not part of the zone are cut out as a 32 m corridor. A street of the zone without the zone tag
--   therefore shows as a hole in the area, and a main road as the border of the area.
-- * Gap: a residential-type segment in no speed, bicycle, living or pedestrian zone whose both ends touch
--   segments of the same zone. A living street inside a Tempo-30 zone is its own zone, not a gap.
--   A way whose speed limit a sign states (`maxspeed:type=sign`, `source:maxspeed=sign`), or whose `maxspeed`
--   differs from the speed of the zone, is no gap: its tags say it is not part of the zone.
--   A segment in an assumed zone (`speed_assumed:*`, speed from `maxspeed` only) is no zone for this rule.
-- * Assumed zones get areas like tagged zones, with `zone_source` `maxspeed`; they get no gaps. An assumed
--   zone needs at least one whole block (90 % zone border): a part without one is a street with a speed limit,
--   not a zone. Such a part stays as a candidate (kind `candidate`) when it lies within 50 m of an area of the
--   same speed (tagged, or assumed with a whole block), so a mapper can check whether it belongs to that zone.
-- INPUT: `_trafficSigns_segments` (linestring 5243), `_trafficSigns_segment_ends`, `_trafficSigns_segment_zones`,
--   `_trafficSigns_highways`, `public.boundaries` (admin level 4, 3857)
-- OUTPUT: `"trafficSignZones"` (replaced: `DELETE` + `INSERT`), one row per area, gap and candidate

\timing on

\echo 'trafficSignZones: check the staging tables of trafficSigns'
DO $$
BEGIN
  IF to_regclass('public."_trafficSigns_segments"') IS NULL
    OR to_regclass('public."_trafficSigns_segment_ends"') IS NULL
    OR to_regclass('public."_trafficSigns_segment_zones"') IS NULL
    OR to_regclass('public."_trafficSigns_highways"') IS NULL
  THEN
    RAISE EXCEPTION 'trafficSignZones: the staging tables of topic trafficSigns are missing. Run topic trafficSigns first, e.g. PROCESS_ONLY_TOPICS=trafficSigns,trafficSignZones.';
  END IF;
  IF to_regclass('public.boundaries') IS NULL THEN
    RAISE EXCEPTION 'trafficSignZones: table boundaries is missing. Run topic boundaries first, e.g. PROCESS_ONLY_TOPICS=boundaries,trafficSigns,trafficSignZones.';
  END IF;
END
$$;

-- 1. Blocks, one chunk per federal state
\echo 'trafficSignZones: 1 blocks per federal state'
SET work_mem = '256MB';

DROP TABLE IF EXISTS "_trafficSignZones_block";

CREATE TABLE "_trafficSignZones_block" (
  id bigserial PRIMARY KEY,
  chunk text NOT NULL,
  geom geometry NOT NULL
);

DO $$
DECLARE
  state record;
  covered geometry;
  region geometry;
  buffered geometry;
  faces integer;
BEGIN
  FOR state IN
    SELECT
      b.id,
      ST_Transform(b.geom, 5243) AS geom
    FROM
      public.boundaries b
    WHERE
      b.tags ->> 'admin_level' = '4'
    ORDER BY
      b.id
  LOOP
    -- Only the part of a state that no earlier state covers is kept, so a face is never produced twice.
    region := CASE WHEN covered IS NULL THEN state.geom ELSE ST_Difference(state.geom, covered) END;
    covered := CASE WHEN covered IS NULL THEN state.geom ELSE ST_Union(covered, state.geom) END;
    IF ST_IsEmpty(region) THEN
      RAISE NOTICE 'trafficSignZones: blocks of % skipped, covered by an earlier state', state.id;
      CONTINUE;
    END IF;

    buffered := ST_Buffer(state.geom, 1000);
    INSERT INTO "_trafficSignZones_block" (chunk, geom)
    SELECT
      state.id,
      f.geom
    FROM (
      SELECT
        (ST_Dump(ST_Polygonize(s.geom))).geom
      FROM
        "_trafficSigns_segments" s
      WHERE
        ST_Intersects(s.geom, buffered)) f
    WHERE
      ST_Area(f.geom) < 250000
      AND ST_Covers(region, ST_PointOnSurface(f.geom));
    GET DIAGNOSTICS faces = ROW_COUNT;
    RAISE NOTICE 'trafficSignZones: blocks of % %', state.id, faces;
  END LOOP;

  IF covered IS NULL THEN
    covered := ST_GeomFromText('GEOMETRYCOLLECTION EMPTY', 5243);
  END IF;

  -- Segments in no state (extracts, missing boundaries) form one chunk, its faces lie in no state. Segments within
  -- 1 km of the edge of the covered area (the outer border of all states and its holes) are included too: a face
  -- that straddles that edge is built from them.
  buffered := ST_Buffer(covered, -1000);
  INSERT INTO "_trafficSignZones_block" (chunk, geom)
  SELECT
    'none',
    f.geom
  FROM (
    SELECT
      (ST_Dump(ST_Polygonize(s.geom))).geom
    FROM
      "_trafficSigns_segments" s
    WHERE
      NOT ST_Contains(buffered, s.geom)) f
  WHERE
    ST_Area(f.geom) < 250000
    AND NOT ST_Covers(covered, ST_PointOnSurface(f.geom));
  GET DIAGNOSTICS faces = ROW_COUNT;
  RAISE NOTICE 'trafficSignZones: blocks outside all states %', faces;
END
$$;

ANALYZE "_trafficSignZones_block";

-- 2. Blocks per zone. The join runs without parallel workers: its parallel hash needs more shared memory
-- than the database container offers.
\echo 'trafficSignZones: 2 zone blocks'
SET max_parallel_workers_per_gather = 0;

DROP TABLE IF EXISTS "_trafficSignZones_block_zone";

CREATE TABLE "_trafficSignZones_block_zone" AS
WITH shares AS (
  SELECT
    b.id AS block_id,
    z.zone,
    b.geom,
    ST_Collect(s.geom) AS zone_border,
    sum(ST_Length(s.geom)) / NULLIF(ST_Perimeter(b.geom), 0) AS share
  FROM
    "_trafficSignZones_block" b
    JOIN "_trafficSigns_segments" s ON s.geom && b.geom
      AND ST_Covers(ST_Boundary(b.geom), s.geom)
    JOIN "_trafficSigns_segment_zones" z ON z.segment_id = s.id
  GROUP BY
    b.id,
    z.zone,
    b.geom
),
border_points AS (
  SELECT
    sh.block_id,
    sh.zone,
    dp.geom AS point,
    ST_DWithin(dp.geom, sh.zone_border, 0.5) AS in_zone
  FROM
    shares sh
    CROSS JOIN LATERAL ST_DumpPoints(ST_Segmentize(ST_ExteriorRing(sh.geom), 10)) dp
  WHERE
    sh.share >= 0.1
    AND sh.share < 0.9
),
cells AS (
  SELECT
    bp.block_id,
    bp.zone,
    (ST_Dump(ST_VoronoiPolygons(ST_Collect(bp.point)))).geom AS cell
  FROM
    border_points bp
  GROUP BY
    bp.block_id,
    bp.zone
),
zone_cells AS (
  SELECT DISTINCT
    c.block_id,
    c.zone,
    c.cell
  FROM
    cells c
    JOIN border_points bp ON bp.block_id = c.block_id
      AND bp.zone = c.zone
      AND bp.in_zone
      AND ST_Intersects(c.cell, bp.point)
)
SELECT
  sh.block_id,
  sh.zone,
  TRUE AS whole,
  sh.geom
FROM
  shares sh
WHERE
  sh.share >= 0.9
UNION ALL
SELECT
  sh.block_id,
  sh.zone,
  FALSE,
  -- A face of the road network can touch itself; ST_MakeValid keeps the intersection from failing on it.
  ST_CollectionExtract(ST_Intersection(ST_MakeValid(sh.geom), ST_UnaryUnion(ST_Collect(zc.cell))), 3)
FROM
  shares sh
  JOIN zone_cells zc ON zc.block_id = sh.block_id
    AND zc.zone = sh.zone
WHERE
  sh.share >= 0.1
  AND sh.share < 0.9
GROUP BY
  sh.block_id,
  sh.zone,
  sh.geom;

RESET max_parallel_workers_per_gather;

-- 3. Blocks and the band along zone segments, per zone. Touching parts of one zone merge.
\echo 'trafficSignZones: 3 parts and merge'
DROP TABLE IF EXISTS "_trafficSignZones_part";

CREATE TABLE "_trafficSignZones_part" AS
SELECT
  zone,
  whole,
  geom
FROM
  "_trafficSignZones_block_zone"
UNION ALL
SELECT
  zone,
  FALSE,
  ST_Buffer(ST_Collect(geom), 15, 'quad_segs=3')
FROM (
  SELECT
    z.zone,
    s.geom,
    ST_ClusterDBSCAN(s.geom, 0, 1) OVER (PARTITION BY z.zone) AS network
  FROM
    "_trafficSigns_segments" s
    JOIN "_trafficSigns_segment_zones" z ON z.segment_id = s.id) n
GROUP BY
  zone,
  network;

DROP TABLE IF EXISTS "_trafficSignZones_merged";

CREATE TABLE "_trafficSignZones_merged" AS
SELECT
  zone,
  bool_or(whole) AS has_whole_block,
  ST_UnaryUnion(ST_Collect(geom)) AS geom
FROM (
  SELECT
    zone,
    whole,
    geom,
    ST_ClusterDBSCAN(geom, 0, 1) OVER (PARTITION BY zone) AS part
  FROM
    "_trafficSignZones_part") p
GROUP BY
  zone,
  part;

-- An assumed part without a whole block is no zone. Near an area of the same speed it is a candidate.
DROP TABLE IF EXISTS "_trafficSignZones_candidate";

CREATE TABLE "_trafficSignZones_candidate" AS
SELECT
  f.zone,
  f.geom
FROM
  "_trafficSignZones_merged" f
WHERE
  starts_with(f.zone, 'speed_assumed:')
  AND NOT f.has_whole_block
  AND EXISTS (
    SELECT
      1
    FROM
      "_trafficSignZones_merged" z
    WHERE
      z.zone IN ('speed:' || split_part(f.zone, ':', 2), f.zone)
      AND (z.has_whole_block OR NOT starts_with(z.zone, 'speed_assumed:'))
      AND ST_DWithin(z.geom, f.geom, 50));

DELETE FROM "_trafficSignZones_merged"
WHERE
  starts_with(zone, 'speed_assumed:')
  AND NOT has_whole_block;

-- 4. Cut out the roads that are not part of the zone, shrink and grow by 6 m, drop slivers, simplify.
\echo 'trafficSignZones: 4 cut out roads outside the zone'
DROP TABLE IF EXISTS "_trafficSignZones_area";

CREATE TABLE "_trafficSignZones_area" AS
SELECT
  m.zone,
  (ST_Dump(ST_Buffer(ST_Buffer(
    CASE WHEN c.geom IS NULL THEN m.geom ELSE ST_Difference(m.geom, c.geom) END,
    -6, 'quad_segs=3'), 6, 'quad_segs=3'))).geom AS geom
FROM
  "_trafficSignZones_merged" m
  LEFT JOIN LATERAL (
    SELECT
      ST_Buffer(ST_Collect(s.geom), 16, 'endcap=flat quad_segs=2') AS geom
    FROM
      "_trafficSigns_segments" s
    WHERE
      ST_Intersects(s.geom, m.geom)
      AND NOT EXISTS (
        SELECT
          1
        FROM
          "_trafficSigns_segment_zones" z
        WHERE
          z.segment_id = s.id
          AND z.zone = m.zone)) c ON TRUE;

DELETE FROM "_trafficSignZones_area"
WHERE
  ST_Area(geom) < 300;

UPDATE "_trafficSignZones_area"
SET
  geom = ST_SimplifyPreserveTopology(geom, 1);

ANALYZE "_trafficSignZones_area";

-- 5. Gaps: a residential-type segment in none of the calming zones whose both ends touch segments of one zone.
-- The assumed zones are no calming zones here, so a gap can lie inside one of them.
\echo 'trafficSignZones: 5 gaps'
DROP TABLE IF EXISTS "_trafficSignZones_gap";

CREATE TABLE "_trafficSignZones_gap" AS
WITH zones AS (
  SELECT DISTINCT
    zone
  FROM
    "_trafficSigns_segment_zones"
  WHERE
    NOT starts_with(zone, 'speed_assumed:')
)
SELECT
  s.id AS segment_id,
  zones.zone,
  s.geom
FROM
  "_trafficSigns_segments" s
  JOIN "_trafficSigns_highways" h USING (way_id)
  CROSS JOIN zones
WHERE
  h.highway IN ('residential', 'living_street', 'unclassified', 'pedestrian', 'road')
  -- A speed limit by a sign along the road, or one that differs from the speed of the zone, states that
  -- the street is not part of the zone.
  AND NOT h.speed_by_sign
  AND NOT (
    starts_with(zones.zone, 'speed:')
    AND h.speed_limit IS NOT NULL
    AND h.speed_limit::text <> split_part(zones.zone, ':', 2))
  AND NOT EXISTS (
    SELECT
      1
    FROM
      "_trafficSigns_segment_zones" sz
    WHERE
      sz.segment_id = s.id
      AND NOT starts_with(sz.zone, 'speed_assumed:')
      AND (sz.zone = zones.zone OR split_part(sz.zone, ':', 1) <> 'parking'))
  AND EXISTS (
    SELECT
      1
    FROM
      "_trafficSigns_segment_ends" e
      JOIN "_trafficSigns_segment_zones" ez ON ez.segment_id = e.segment_id
    WHERE
      e.node_id = s.from_node
      AND e.segment_id <> s.id
      AND ez.zone = zones.zone)
  AND EXISTS (
    SELECT
      1
    FROM
      "_trafficSigns_segment_ends" e
      JOIN "_trafficSigns_segment_zones" ez ON ez.segment_id = e.segment_id
    WHERE
      e.node_id = s.to_node
      AND e.segment_id <> s.id
      AND ez.zone = zones.zone);

-- 6. Output: one row per area, gap and candidate. A gap is the 16 m buffer of its segment and counts one street.
-- An assumed zone (`speed_assumed:<speed>`) is written as zone_class `speed` with zone_source `maxspeed`.
-- An area gets `traffic_sign`: the sign of its zone class.
\echo 'trafficSignZones: 6 output'
DROP TABLE IF EXISTS "_trafficSignZones_output";

CREATE TABLE "_trafficSignZones_output" AS
WITH elements AS (
  SELECT
    'zone' AS kind,
    a.zone,
    ST_Transform(a.geom, 3857) AS geom,
    (
      SELECT
        count(*)
      FROM
        "_trafficSigns_segments" s
        JOIN "_trafficSigns_segment_zones" z ON z.segment_id = s.id
      WHERE
        z.zone = a.zone
        AND ST_Intersects(s.geom, a.geom)) AS streets
  FROM
    "_trafficSignZones_area" a
  UNION ALL
  SELECT
    'candidate',
    c.zone,
    ST_Transform(c.geom, 3857),
    (
      SELECT
        count(*)
      FROM
        "_trafficSigns_segments" s
        JOIN "_trafficSigns_segment_zones" z ON z.segment_id = s.id
      WHERE
        z.zone = c.zone
        AND ST_Intersects(s.geom, c.geom))
  FROM
    "_trafficSignZones_candidate" c
  UNION ALL
  SELECT
    'gap',
    g.zone,
    ST_Transform(ST_Buffer(g.geom, 16, 'endcap=flat quad_segs=2'), 3857),
    1
  FROM
    "_trafficSignZones_gap" g
),
placed AS (
  SELECT
    e.*,
    ST_PointOnSurface(e.geom) AS point
  FROM
    elements e
),
keyed AS (
  SELECT
    p.*,
    CASE p.kind WHEN 'zone' THEN 'area' ELSE p.kind END || '/' || replace(p.zone, ':', '-') || '/'
      || (round(ST_X(p.point) / 10) * 10)::bigint || '_' || (round(ST_Y(p.point) / 10) * 10)::bigint AS base_id
  FROM
    placed p
),
ranked AS (
  SELECT
    k.*,
    count(*) OVER (PARTITION BY k.base_id) AS same_id,
    row_number() OVER (PARTITION BY k.base_id ORDER BY ST_Area(k.geom) DESC, ST_AsBinary(k.geom)) AS nth
  FROM
    keyed k
)
SELECT
  CASE WHEN r.same_id > 1 THEN r.base_id || '/' || r.nth ELSE r.base_id END AS id,
  jsonb_strip_nulls(jsonb_build_object(
    'kind', r.kind,
    'zone_class', CASE WHEN starts_with(r.zone, 'speed_assumed:') THEN 'speed' ELSE split_part(r.zone, ':', 1) END,
    'zone_value', CASE WHEN position(':' IN r.zone) > 0 THEN substr(r.zone, position(':' IN r.zone) + 1) END,
    'zone_source', CASE WHEN starts_with(r.zone, 'speed_assumed:') THEN 'maxspeed' ELSE 'tag' END,
    -- The sign of the zone class, so the Inspector draws it; assumed zones get it too.
    'traffic_sign', CASE
      WHEN r.kind <> 'zone' THEN NULL
      WHEN r.zone IN ('speed:30', 'speed_assumed:30') THEN 'DE:274.1'
      WHEN r.zone IN ('speed:20', 'speed_assumed:20') THEN 'DE:274.1-20'
      WHEN r.zone IN ('speed:10', 'speed_assumed:10') THEN 'DE:274.1-10'
      WHEN r.zone = 'bicycle' THEN 'DE:244.3'
      WHEN r.zone = 'living' THEN 'DE:325.1'
      WHEN r.zone = 'pedestrian' THEN 'DE:242.1'
      WHEN starts_with(r.zone, 'parking:') THEN 'DE:290.1'
    END,
    'streets', r.streets)) AS tags,
  ST_Multi(r.geom) AS geom
FROM
  ranked r;

-- 7. Replace the zone table. Its indexes stay, the table is created by topic trafficSigns.
DELETE FROM "trafficSignZones";

INSERT INTO "trafficSignZones" (id, tags, meta, geom, minzoom)
SELECT
  id,
  tags,
  NULL,
  geom,
  9
FROM
  "_trafficSignZones_output";

ANALYZE "trafficSignZones";

DROP TABLE "_trafficSignZones_output";

DROP TABLE "_trafficSignZones_gap";

DROP TABLE "_trafficSignZones_candidate";

DROP TABLE "_trafficSignZones_area";

DROP TABLE "_trafficSignZones_merged";

DROP TABLE "_trafficSignZones_part";

DROP TABLE "_trafficSignZones_block_zone";

DROP TABLE "_trafficSignZones_block";
