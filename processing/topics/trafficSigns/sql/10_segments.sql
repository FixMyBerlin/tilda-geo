-- WHAT IT DOES:
-- Cut the road network into segments. A segment runs from one cut to the next cut on the same way.
-- A node is a cut when a road ends there or when three or more road legs meet there. Only road-class
-- ways form the network; other ways are not split.
-- INPUT: `_trafficSigns_highways` (linestring 5243), `_trafficSigns_node_way`
-- OUTPUT: `_trafficSigns_road_nodes`, `_trafficSigns_segments` (linestring 5243),
--   `_trafficSigns_segment_ends`, `_trafficSigns_segment_zones`

-- 1. Road legs per node: a way end counts 1, a way passing through counts 2.
DROP TABLE IF EXISTS "_trafficSigns_road_nodes";

CREATE TABLE "_trafficSigns_road_nodes" AS
SELECT
  node_id,
  SUM(1 + (NOT is_terminal_node)::int)::int AS degree
FROM
  "_trafficSigns_node_way"
WHERE
  class = 'road'
GROUP BY
  node_id
HAVING
  count(*) > 1
  OR bool_or(is_terminal_node);

CREATE UNIQUE INDEX ON "_trafficSigns_road_nodes" (node_id);

ANALYZE "_trafficSigns_road_nodes";

-- 2. Segments between consecutive cuts on a way.
DROP TABLE IF EXISTS "_trafficSigns_segments";

CREATE TABLE "_trafficSigns_segments" AS
WITH cuts AS (
  SELECT
    nw.way_id,
    nw.idx,
    nw.node_id,
    n.degree
  FROM
    "_trafficSigns_node_way" nw
    JOIN "_trafficSigns_road_nodes" n USING (node_id)
  WHERE
    nw.class = 'road'
    AND (nw.is_terminal_node OR n.degree <> 2)
),
pairs AS (
  SELECT
    way_id,
    idx AS idx_from,
    node_id AS from_node,
    degree AS from_degree,
    LEAD(idx) OVER w AS idx_to,
    LEAD(node_id) OVER w AS to_node,
    LEAD(degree) OVER w AS to_degree
  FROM
    cuts WINDOW w AS (PARTITION BY way_id ORDER BY idx)
)
SELECT
  row_number() OVER (ORDER BY p.way_id, p.idx_from) AS id,
  p.way_id,
  p.idx_from,
  p.idx_to,
  p.from_node,
  p.to_node,
  p.from_degree,
  p.to_degree,
  h.oneway,
  h.sign_forward,
  h.sign_backward,
  h.sign_forward_is_zone,
  h.sign_backward_is_zone,
  h.zone_speed,
  h.zone_speed_source,
  h.zone_bicycle,
  h.zone_living,
  h.zone_pedestrian,
  h.zone_parking,
  CASE
    WHEN p.idx_from = 1
      AND p.idx_to = ST_NPoints(h.geom) THEN h.geom
    ELSE ST_MakeLine(ARRAY(
      SELECT
        ST_PointN(h.geom, i)
      FROM
        generate_series(p.idx_from, p.idx_to) i))
  END AS geom
FROM
  pairs p
  JOIN "_trafficSigns_highways" h USING (way_id)
WHERE
  p.idx_to IS NOT NULL
  AND p.idx_to > p.idx_from;

CREATE UNIQUE INDEX ON "_trafficSigns_segments" (id);

CREATE INDEX ON "_trafficSigns_segments" USING gist (geom);

CREATE INDEX ON "_trafficSigns_segments" (from_node);

CREATE INDEX ON "_trafficSigns_segments" (to_node);

CREATE INDEX ON "_trafficSigns_segments" (way_id, idx_from);

ANALYZE "_trafficSigns_segments";

-- 3. Zone membership as rows. A segment can be in several zones. A speed that is only assumed from `maxspeed`
-- is the zone `speed_assumed:<speed>`, so it never merges with a tagged zone of the same speed.
DROP TABLE IF EXISTS "_trafficSigns_segment_zones";

CREATE TABLE "_trafficSigns_segment_zones" AS
SELECT
  s.id AS segment_id,
  z.zone
FROM
  "_trafficSigns_segments" s
  CROSS JOIN LATERAL (
    VALUES
      (CASE WHEN s.zone_speed_source = 'maxspeed' THEN 'speed_assumed:' ELSE 'speed:' END || s.zone_speed),
      (CASE WHEN s.zone_bicycle THEN 'bicycle' END),
      (CASE WHEN s.zone_living THEN 'living' END),
      (CASE WHEN s.zone_pedestrian THEN 'pedestrian' END),
      ('parking:' || s.zone_parking)
  ) z (zone)
WHERE
  z.zone IS NOT NULL;

CREATE INDEX ON "_trafficSigns_segment_zones" (segment_id);

CREATE INDEX ON "_trafficSigns_segment_zones" (zone);

ANALYZE "_trafficSigns_segment_zones";

-- 4. Both ends of every segment. `slot` is the travel direction that enters the segment at that end,
-- `degree` the road legs at the node, `can_enter` whether that direction is allowed by `oneway`.
-- `sign` is the sign of the entering direction, `sign_is_zone` whether its first sign is a zone sign,
-- `sign_leaving` the sign of the opposite direction.
DROP TABLE IF EXISTS "_trafficSigns_segment_ends";

CREATE TABLE "_trafficSigns_segment_ends" AS
SELECT
  id AS segment_id,
  way_id,
  'forward' AS slot,
  from_node AS node_id,
  from_degree AS degree,
  sign_forward AS sign,
  sign_forward_is_zone AS sign_is_zone,
  sign_backward AS sign_leaving,
  oneway <> '-1' AS can_enter,
  false AS at_end
FROM
  "_trafficSigns_segments"
UNION ALL
SELECT
  id,
  way_id,
  'backward',
  to_node,
  to_degree,
  sign_backward,
  sign_backward_is_zone,
  sign_forward,
  oneway <> 'yes',
  true
FROM
  "_trafficSigns_segments";

CREATE INDEX ON "_trafficSigns_segment_ends" (node_id);

CREATE INDEX ON "_trafficSigns_segment_ends" (segment_id);

ANALYZE "_trafficSigns_segment_ends";
