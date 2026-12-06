-- WHAT IT DOES:
-- Place every sign row on the road network and give it a direction where its tags state none.
-- * Sign on a way (its node is a vertex of a kept way): the parent is the road-class way when there is
--   one, then a way that continues from the node in the row's direction (forward: the node is not the
--   way's last vertex, backward: not its first), then a way on which the node is a vertex inside rather
--   than at its end, then the lowest way id.
--   The direction is the bearing of the parent over 10 m to either side of the node, turned by 180 degrees
--   for the forward row.
--   A node where three or more road legs meet keeps only its tagged direction.
-- * Sign beside the road: the parent is a road-class way within 20 m. The one whose tags state the sign wins
--   (`sign_support`, from the converter catalogue), then the one that runs parallel to a tagged direction
--   (within 30 degrees), then the nearest. The sign faces away from
--   the road (azimuth from the sign to the closest point of the road, minus 90 degrees). The row governs
--   the forward slot when its direction is within 90 degrees of the reverse of the road's forward
--   azimuth there, else the backward slot. The backward row of a sign beside the road faces the opposite
--   way of its forward row. A sign without a road within 20 m gets an error row `SIGN_WITHOUT_ROAD`.
-- * Tagged directions are never replaced. Directions are integers from 0 to 359.
-- INPUT: "trafficSigns" (`slot` per row), `_trafficSigns_node_way`, `_trafficSigns_highways` (linestring 5243),
--   `_trafficSigns_road_nodes`, `_trafficSigns_segments`
-- OUTPUT: `_trafficSigns_node_placement`, tags `direction`, `direction_source`, `sign_source` on "trafficSigns",
--   rows `SIGN_WITHOUT_ROAD` in "trafficSigns_errors"

-- 1. Sign rows that are a vertex of a kept way, with their parent way and the road legs at the node.
DROP TABLE IF EXISTS _trafficSigns_sign_on_way;

CREATE TEMP TABLE _trafficSigns_sign_on_way AS
SELECT DISTINCT ON (t.id)
  t.id,
  t.osm_id,
  t.tags,
  t.geom,
  t.slot,
  nw.way_id,
  nw.idx,
  h.class,
  h.geom AS line,
  COALESCE(rn.degree, 2) AS legs
FROM
  "trafficSigns" t
  JOIN "_trafficSigns_node_way" nw ON nw.node_id = t.osm_id
    AND nw.is_sign_node
  JOIN "_trafficSigns_highways" h ON h.way_id = nw.way_id
  LEFT JOIN "_trafficSigns_road_nodes" rn ON rn.node_id = t.osm_id
ORDER BY
  t.id,
  (h.class = 'road') DESC,
  -- A row governs the road after the node in its slot's direction: forward along the way, backward
  -- against it. So a forward row avoids a way that ends at the node, a backward row one that starts there.
  CASE WHEN t.slot = 'backward' THEN nw.idx = 1 ELSE nw.is_terminal_node AND nw.idx <> 1 END,
  nw.is_terminal_node,
  nw.way_id;

-- 2. Sign rows beside the road: their road-class way within 20 m, see above.
DROP TABLE IF EXISTS _trafficSigns_sign_beside;

CREATE TEMP TABLE _trafficSigns_sign_beside AS
WITH signs AS (
  SELECT
    t.id,
    t.osm_id,
    t.tags,
    t.geom,
    t.slot,
    ST_Transform(t.geom, 5243) AS point,
    -- The signs of the value in the form of the catalogue: `DE:274.1[20],1020-30` gives `274.1-20`, `1020-30`.
    ARRAY(
      SELECT
        regexp_replace(regexp_replace(trim(part), '^DE:', ''), '\[([^\]]*)\]', '-\1')
      FROM
        regexp_split_to_table(t.tags ->> 'traffic_sign', '[,;]') AS part) AS sign_parts,
    (t.tags ->> 'direction')::numeric AS tagged_direction
  FROM
    "trafficSigns" t
  WHERE
    NOT EXISTS (
      SELECT
        1
      FROM
        _trafficSigns_sign_on_way o
      WHERE
        o.id = t.id)),
candidates AS (
  SELECT
    s.*,
    h.way_id,
    h.geom AS line,
    ST_Distance(h.geom, s.point) AS distance_m,
    (
      SELECT
        COALESCE(sum((h.sign_support ->> part)::int), 0)
      FROM
        unnest(s.sign_parts) AS part) AS tag_support,
    ST_LineLocatePoint(h.geom, s.point) AS fraction,
    ST_Length(h.geom) AS length_m
  FROM
    signs s
    JOIN "_trafficSigns_highways" h ON h.class = 'road'
      AND ST_DWithin(h.geom, s.point, 20)
),
scored AS (
  SELECT
    c.*,
    -- 1 when the road runs within 30 degrees of the tagged direction (or against it) at the sign.
    CASE WHEN c.tagged_direction IS NOT NULL
      AND ABS(COS(RADIANS(c.tagged_direction - DEGREES(ST_Azimuth(
        ST_LineInterpolatePoint(c.line, GREATEST(c.fraction - 2 / NULLIF(c.length_m, 0), 0)),
        ST_LineInterpolatePoint(c.line, LEAST(c.fraction + 2 / NULLIF(c.length_m, 0), 1))))))) >= COS(RADIANS(30))
      THEN 1 ELSE 0 END AS direction_fit
  FROM
    candidates c
)
SELECT DISTINCT ON (sc.id)
  sc.id,
  sc.osm_id,
  sc.tags,
  sc.geom,
  sc.slot,
  sc.point,
  sc.way_id,
  sc.line,
  sc.distance_m
FROM
  scored sc
ORDER BY
  sc.id,
  sc.tag_support DESC,
  sc.direction_fit DESC,
  sc.distance_m,
  sc.way_id;

-- 3. The road segment nearest to each beside sign gives the road's forward azimuth there. The sign
-- faces away from the road, so its facing is the azimuth from the sign to the road, minus 90 degrees.
DROP TABLE IF EXISTS _trafficSigns_sign_beside_road;

CREATE TEMP TABLE _trafficSigns_sign_beside_road AS
SELECT
  b.id,
  b.osm_id,
  b.tags,
  b.geom,
  b.slot,
  b.way_id,
  b.distance_m,
  seg.idx,
  ROUND(seg.azimuth)::int % 360 AS road_forward,
  ((ROUND(DEGREES(ST_Azimuth(b.point, ST_ClosestPoint(b.line, b.point))) - 90)::int % 360) + 360) % 360 AS facing
FROM
  _trafficSigns_sign_beside b
  CROSS JOIN LATERAL (
    SELECT
      s.idx,
      DEGREES(ST_Azimuth(ST_PointN(b.line, s.idx), ST_PointN(b.line, s.idx + 1))) AS azimuth
    FROM
      generate_series(1, ST_NPoints(b.line) - 1) AS s (idx)
    WHERE
      ST_Azimuth(ST_PointN(b.line, s.idx), ST_PointN(b.line, s.idx + 1)) IS NOT NULL
    ORDER BY
      ST_Distance(ST_MakeLine(ST_PointN(b.line, s.idx), ST_PointN(b.line, s.idx + 1)), b.point)
    LIMIT 1) seg;

-- 4. Every sign row with its parent, slot and derived direction.
DROP TABLE IF EXISTS _trafficSigns_sign_result;

CREATE TEMP TABLE _trafficSigns_sign_result AS
WITH on_way_located AS (
  -- The position of the node on its parent. The first and last vertex are set, so a closed way does not
  -- locate its last vertex at the start.
  SELECT
    o.*,
    ST_Length(o.line) AS length_m,
    CASE
      WHEN o.idx = 1 THEN 0
      WHEN o.idx = ST_NPoints(o.line) THEN 1
      ELSE ST_LineLocatePoint(o.line, ST_PointN(o.line, o.idx))
    END AS fraction
  FROM
    _trafficSigns_sign_on_way o
),
on_way AS (
  -- The bearing over 10 m to either side of the node, so a short kink next to it does not turn the sign.
  SELECT
    o.*,
    ROUND(DEGREES(ST_Azimuth(
      ST_LineInterpolatePoint(o.line, GREATEST(o.fraction - 10 / NULLIF(o.length_m, 0), 0)),
      ST_LineInterpolatePoint(o.line, LEAST(o.fraction + 10 / NULLIF(o.length_m, 0), 1))))
    )::int % 360 AS bearing
  FROM
    on_way_located o
),
beside AS (
  SELECT
    b.*,
    CASE WHEN b.slot = 'backward' THEN (b.facing + 180) % 360 ELSE b.facing END AS facing_row,
    ((ROUND((b.tags ->> 'direction')::numeric)::int % 360) + 360) % 360 AS tag_direction
  FROM
    _trafficSigns_sign_beside_road b
),
beside_slot AS (
  SELECT
    b.*,
    (COALESCE(b.tag_direction, b.facing_row) - (b.road_forward + 180) % 360 + 360) % 360 AS off_reverse
  FROM
    beside b
)
SELECT
  w.id,
  w.osm_id,
  w.tags,
  w.geom,
  'node_on' AS sign_source,
  w.way_id,
  w.idx,
  seg.id AS segment_id,
  w.slot,
  0::numeric AS distance_m,
  CASE
    WHEN w.legs >= 3 OR w.bearing IS NULL THEN NULL
    WHEN w.slot = 'forward' THEN (w.bearing + 180) % 360
    ELSE w.bearing
  END AS direction,
  CASE
    WHEN w.legs >= 3 OR w.bearing IS NULL THEN NULL
    ELSE 'way_orientation'
  END AS direction_source
FROM
  on_way w
  LEFT JOIN LATERAL (
    SELECT
      s.id
    FROM
      "_trafficSigns_segments" s
    WHERE
      w.class = 'road'
      AND s.way_id = w.way_id
      AND s.idx_from <= w.idx
      AND w.idx <= s.idx_to
    ORDER BY
      (CASE WHEN w.slot = 'forward' THEN s.idx_from = w.idx ELSE s.idx_to = w.idx END) DESC,
      s.id
    LIMIT 1) seg ON true
UNION ALL
SELECT
  b.id,
  b.osm_id,
  b.tags,
  b.geom,
  'node_beside',
  b.way_id,
  b.idx,
  seg.id,
  CASE
    WHEN b.off_reverse IS NULL THEN b.slot
    WHEN b.off_reverse <= 90 OR b.off_reverse >= 270 THEN 'forward'
    ELSE 'backward'
  END,
  ROUND(b.distance_m::numeric, 1),
  CASE WHEN b.tag_direction IS NULL THEN b.facing_row END,
  CASE WHEN b.tag_direction IS NULL AND b.facing_row IS NOT NULL THEN 'assigned_road' END
FROM
  beside_slot b
  LEFT JOIN LATERAL (
    SELECT
      s.id
    FROM
      "_trafficSigns_segments" s
    WHERE
      s.way_id = b.way_id
      AND s.idx_from <= b.idx
      AND b.idx < s.idx_to
    LIMIT 1) seg ON true
UNION ALL
SELECT
  t.id,
  t.osm_id,
  t.tags,
  t.geom,
  'node_beside',
  NULL::bigint,
  NULL::int,
  NULL::bigint,
  NULL::text,
  NULL::numeric,
  NULL::int,
  NULL::text
FROM
  "trafficSigns" t
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      _trafficSigns_sign_on_way o
    WHERE
      o.id = t.id)
  AND NOT EXISTS (
    SELECT
      1
    FROM
      _trafficSigns_sign_beside b
    WHERE
      b.id = t.id);

-- 5. Parent way and vertex of every placed sign. `idx` is the sign's own vertex on a way, and for a sign
-- beside the road the first vertex of the closest piece of the road.
DROP TABLE IF EXISTS "_trafficSigns_node_placement";

CREATE TABLE "_trafficSigns_node_placement" AS
SELECT
  r.id,
  r.osm_id AS node_id,
  r.way_id,
  r.idx,
  r.segment_id,
  r.slot,
  r.sign_source,
  r.distance_m
FROM
  _trafficSigns_sign_result r
WHERE
  r.way_id IS NOT NULL;

CREATE INDEX ON "_trafficSigns_node_placement" (id);

CREATE INDEX ON "_trafficSigns_node_placement" (way_id);

CREATE INDEX ON "_trafficSigns_node_placement" (segment_id);

ANALYZE "_trafficSigns_node_placement";

-- 6. Write the placement and the derived direction onto the sign rows. A tagged direction stays.
UPDATE
  "trafficSigns" t
SET
  tags = t.tags || jsonb_strip_nulls(jsonb_build_object(
    'sign_source', r.sign_source,
    'direction', CASE WHEN t.tags ? 'direction' THEN NULL ELSE r.direction END,
    'direction_source', CASE WHEN t.tags ? 'direction' THEN NULL ELSE r.direction_source END))
FROM
  _trafficSigns_sign_result r
WHERE
  t.id = r.id;

-- 7. Directions are integers from 0 to 359, tagged and derived alike.
UPDATE
  "trafficSigns"
SET
  tags = jsonb_set(tags, '{direction}', to_jsonb(((ROUND((tags ->> 'direction')::numeric)::int % 360) + 360) % 360))
WHERE
  tags ? 'direction';

-- 8. Signs without a road within 20 m: one error row per sign node.
INSERT INTO "trafficSigns_errors" (id, osm_type, osm_id, tags, meta, geom, minzoom)
SELECT DISTINCT ON (t.osm_id)
  'node/' || t.osm_id,
  'N',
  t.osm_id,
  (t.tags - 'offset') || jsonb_build_object(
    '_caller_name', 'trafficSigns_node_direction',
    '_error_type', 'SIGN_WITHOUT_ROAD',
    '_instruction', 'This sign node stands beside the road, but there is no road within 20 m that it belongs to. Please check the position of the sign or whether the road is missing in OSM.'),
  '{}'::jsonb,
  t.geom,
  0
FROM
  "trafficSigns" t
  JOIN _trafficSigns_sign_result r ON r.id = t.id
WHERE
  r.way_id IS NULL
ORDER BY
  t.osm_id,
  t.id;
