-- WHAT IT DOES:
-- Rewrite "trafficSigns" to one row per position: a sign node or a derived way point.
-- * Sign node: `node/<osm_id>`. Its tags are those of the forward row, or of the backward row when there is
--   no forward row; `traffic_sign`, `direction`, `direction_source` and `sign_source` come from that row.
-- * Derived way point: `way/<way_id>/<node_id>/<slot>`. Its `osm_type` is `W`, `osm_id` the way. `meta` stays empty.
-- * `slot` is the slot of the row the position takes its tags from (forward first).
-- * `minzoom` is 13 on every row: the map draws signs from zoom 13, so lower zoom tiles stay empty.
-- * `columns` is the text of a JSON array, forward first: `{"d": direction rounded to 15, "s": sign}` per slot.
-- * One sign mapped twice, as a sign node on the road and as a pole beside it, is one position: the pole.
--   The row of the node on the road goes when the pole has the same `traffic_sign`, faces the same way
--   (within 45 degrees, or one of them without direction) and stands within half the road width + 3 m.
--   The pole lists the node in `grouped_ids` (`node/<id>`, separated by `;`). A node on the road with
--   another direction left keeps that one.
-- * A sign node lists the road its rows were placed on in `road_ids` (`way/<id>`, separated by `;`): the way it
--   is a vertex of, or for a pole the road chosen in `15_node_direction`.
-- INPUT: "trafficSigns" (sign node rows), `_trafficSigns_derived_way` (survivors),
--   `_trafficSigns_node_placement`, `_trafficSigns_highways` (`width`)
-- OUTPUT: "trafficSigns"

-- 1. Sign rows on the road that a pole beside it repeats.
DROP TABLE IF EXISTS _trafficSigns_beside_points;

CREATE TEMP TABLE _trafficSigns_beside_points AS
SELECT
  t.id,
  t.osm_id,
  t.tags ->> 'traffic_sign' AS sign,
  (t.tags ->> 'direction')::numeric AS direction,
  ST_Transform(t.geom, 5243) AS point
FROM
  "trafficSigns" t
WHERE
  t.tags ->> 'sign_source' = 'node_beside';

CREATE INDEX ON _trafficSigns_beside_points USING gist (point);

DROP TABLE IF EXISTS "_trafficSigns_grouped";

CREATE TABLE "_trafficSigns_grouped" AS
SELECT DISTINCT ON (o.id)
  o.id AS on_row_id,
  o.osm_id AS on_node_id,
  b.osm_id AS pole_node_id
FROM
  "trafficSigns" o
  JOIN "_trafficSigns_node_placement" p ON p.id = o.id
  JOIN "_trafficSigns_highways" h ON h.way_id = p.way_id
  JOIN _trafficSigns_beside_points b ON b.sign = o.tags ->> 'traffic_sign'
    AND b.osm_id <> o.osm_id
    AND ST_DWithin(b.point, ST_Transform(o.geom, 5243), h.width / 2 + 3)
WHERE
  o.tags ->> 'sign_source' = 'node_on'
  AND (o.tags ->> 'direction' IS NULL
    OR b.direction IS NULL
    OR LEAST(ABS((o.tags ->> 'direction')::numeric - b.direction), 360 - ABS((o.tags ->> 'direction')::numeric - b.direction)) <= 45)
ORDER BY
  o.id,
  ST_Distance(b.point, ST_Transform(o.geom, 5243)),
  b.osm_id;

-- 2. One row per position.

DROP TABLE IF EXISTS "_trafficSigns_output";

CREATE TABLE "_trafficSigns_output" AS
WITH elements AS (
  SELECT
    'node/' || t.osm_id AS id,
    t.osm_type,
    t.osm_id,
    t.tags,
    t.meta,
    t.geom,
    CASE WHEN t.slot = 'backward' THEN 2 ELSE 1 END AS slot_rank,
    t.tags ->> 'traffic_sign' AS sign,
    (t.tags ->> 'direction')::numeric AS direction,
    t.slot
  FROM
    "trafficSigns" t
  WHERE
    NOT EXISTS (
      SELECT
        1
      FROM
        "_trafficSigns_grouped" g
      WHERE
        g.on_row_id = t.id)
  UNION ALL
  SELECT
    d.id,
    'W',
    d.way_id,
    jsonb_strip_nulls(jsonb_build_object(
      'traffic_sign', d.sign,
      'direction', d.direction,
      'direction_source', 'way_derived',
      'sign_source', 'way_derived')),
    NULL,
    ST_Transform(d.geom, 3857),
    1,
    d.sign,
    d.direction,
    d.slot
  FROM
    "_trafficSigns_derived_way" d
),
columns_text AS (
  SELECT
    e.id,
    jsonb_agg(jsonb_build_object(
      'd', (ROUND(e.direction / 15) * 15)::int % 360,
      's', e.sign)
    ORDER BY e.slot_rank)::text AS value
  FROM
    elements e
  GROUP BY
    e.id
),
roads AS (
  SELECT
    'node/' || p.node_id AS id,
    string_agg(DISTINCT 'way/' || p.way_id, ';') AS ids
  FROM
    "_trafficSigns_node_placement" p
  WHERE
    NOT EXISTS (
      SELECT
        1
      FROM
        "_trafficSigns_grouped" g
      WHERE
        g.on_row_id = p.id)
  GROUP BY
    p.node_id
),
grouped AS (
  SELECT
    'node/' || g.pole_node_id AS id,
    string_agg(DISTINCT 'node/' || g.on_node_id, ';') AS ids
  FROM
    "_trafficSigns_grouped" g
  GROUP BY
    g.pole_node_id
),
positions AS (
  SELECT DISTINCT ON (e.id)
    e.id,
    e.osm_type,
    e.osm_id,
    e.tags,
    e.meta,
    e.geom,
    e.slot
  FROM
    elements e
  ORDER BY
    e.id,
    e.slot_rank
)
SELECT
  p.id,
  p.osm_type,
  p.osm_id,
  p.tags || jsonb_build_object('columns', c.value) || jsonb_strip_nulls(jsonb_build_object('grouped_ids', gr.ids, 'road_ids', ro.ids)) AS tags,
  p.meta,
  p.geom,
  13 AS minzoom,
  p.slot
FROM
  positions p
  JOIN columns_text c USING (id)
  LEFT JOIN grouped gr USING (id)
  LEFT JOIN roads ro USING (id);

CREATE UNIQUE INDEX ON "_trafficSigns_output" (id);

ANALYZE "_trafficSigns_output";

DELETE FROM "trafficSigns";

INSERT INTO "trafficSigns" (id, osm_type, osm_id, tags, meta, geom, minzoom, slot)
SELECT
  id,
  osm_type,
  osm_id,
  tags,
  meta,
  geom,
  minzoom,
  slot
FROM
  "_trafficSigns_output";

DROP TABLE "_trafficSigns_output";

ANALYZE "trafficSigns";
