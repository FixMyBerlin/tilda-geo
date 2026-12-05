-- WHAT IT DOES:
-- Decide which derived way points survive, by identity instead of distance. A derived way point on a segment
-- and slot is covered by a sign node there with the same sign string, and in conflict with a sign node there
-- with a different one. Covered and conflicting points leave `_trafficSigns_derived_way`; the others stay.
-- Only related signs can conflict: two signs of the same family (same sign number before `.`, `-` or `[`; the
-- path signs 237, 239, 240 and 241 are one family). A `DE:222` node on a `DE:244.1` street says nothing about
-- the way tag, and neither does a value that is no sign number (`city_limit`).
-- Each conflict is an error row `SIGN_CONFLICT` in "trafficSigns_errors" on the sign node.
-- INPUT: `_trafficSigns_derived_way`, `_trafficSigns_node_placement`, "trafficSigns"
-- OUTPUT: `_trafficSigns_derived_suppressed` (geom 3857, `reason` covered | conflict), `_trafficSigns_conflicts`
--   (geom 3857, the sign node and its row `sign_row_id`, `kind` main_sign | supplement), rows in "trafficSigns_errors"

-- The main sign of a sanitized value: its first sign without `DE:`, with `274[30]` written as `274-30`.
CREATE OR REPLACE FUNCTION "_trafficSigns_main_sign"(value text)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE PARALLEL SAFE
  AS $$
  SELECT
    regexp_replace(regexp_replace((regexp_split_to_array(value, '[,;]'))[1], '^DE:', ''), '\[([^\]]*)\]', '-\1')
$$;

CREATE OR REPLACE FUNCTION "_trafficSigns_sign_family"(value text)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE PARALLEL SAFE
  AS $$
  SELECT
    CASE WHEN "_trafficSigns_main_sign"(value) ~ '^(237|239|240|241)([^0-9]|$)' THEN 'path'
    ELSE substring("_trafficSigns_main_sign"(value) FROM '^[0-9]+')
    END
$$;

-- 1. The sign nodes of every segment and slot, as one array of sanitized signs. Derived way points that are
-- covered or conflicting leave the derived table.
DROP TABLE IF EXISTS "_trafficSigns_derived_suppressed";

CREATE TABLE "_trafficSigns_derived_suppressed" AS
WITH node_slots AS (
  SELECT
    p.segment_id,
    p.slot,
    array_agg(t.tags ->> 'traffic_sign') AS signs
  FROM
    "_trafficSigns_node_placement" p
    JOIN "trafficSigns" t ON t.id = p.id
  WHERE
    p.segment_id IS NOT NULL
  GROUP BY
    p.segment_id,
    p.slot
),
judged AS (
  SELECT
    d.id,
    d.segment_id,
    d.way_id,
    d.slot,
    d.node_id,
    d.sign,
    d.direction,
    d.geom,
    COALESCE(d.sign = ANY (ns.signs), FALSE) AS covered,
    EXISTS (
      SELECT
        1
      FROM
        unnest(ns.signs) AS n (sign)
      WHERE
        n.sign <> d.sign
        AND "_trafficSigns_sign_family"(n.sign) = "_trafficSigns_sign_family"(d.sign)) AS conflict
  FROM
    "_trafficSigns_derived_way" d
    LEFT JOIN node_slots ns ON ns.segment_id = d.segment_id
      AND ns.slot = d.slot
)
SELECT
  j.id,
  j.segment_id,
  j.way_id,
  j.slot,
  j.node_id,
  j.sign,
  j.direction,
  CASE WHEN j.covered THEN 'covered' ELSE 'conflict' END AS reason,
  ST_Transform(j.geom, 3857) AS geom
FROM
  judged j
WHERE
  j.covered
  OR j.conflict;

CREATE UNIQUE INDEX ON "_trafficSigns_derived_suppressed" (id);

ANALYZE "_trafficSigns_derived_suppressed";

DELETE FROM "_trafficSigns_derived_way" d
USING "_trafficSigns_derived_suppressed" s
WHERE
  s.id = d.id;

-- 2. Conflicts: the nearest sign node on the same segment and slot with a different sign of the same family.
DROP TABLE IF EXISTS "_trafficSigns_conflicts";

CREATE TABLE "_trafficSigns_conflicts" AS
SELECT
  s.way_id,
  s.segment_id,
  s.slot,
  c.node_id,
  c.sign_row_id,
  c.sign AS node_sign,
  s.sign AS way_sign,
  s.id AS derived_id,
  c.geom,
  CASE WHEN "_trafficSigns_main_sign"(c.sign) = "_trafficSigns_main_sign"(s.sign) THEN 'supplement' ELSE 'main_sign' END AS kind
FROM
  "_trafficSigns_derived_suppressed" s
  JOIN LATERAL (
    SELECT
      p.node_id,
      t.id AS sign_row_id,
      t.tags ->> 'traffic_sign' AS sign,
      t.geom
    FROM
      "_trafficSigns_node_placement" p
      JOIN "trafficSigns" t ON t.id = p.id
    WHERE
      p.segment_id = s.segment_id
      AND p.slot = s.slot
      AND t.tags ->> 'traffic_sign' <> s.sign
      AND "_trafficSigns_sign_family"(t.tags ->> 'traffic_sign') = "_trafficSigns_sign_family"(s.sign)
    ORDER BY
      ST_Distance(t.geom, s.geom)
    LIMIT 1) c ON true
WHERE
  s.reason = 'conflict';

ANALYZE "_trafficSigns_conflicts";

INSERT INTO "trafficSigns_errors" (id, osm_type, osm_id, tags, meta, geom, minzoom)
SELECT
  'node/' || c.node_id,
  'N',
  c.node_id,
  t.tags || jsonb_build_object(
    '_caller_name', 'trafficSigns_merge',
    '_error_type', 'SIGN_CONFLICT',
    '_instruction', 'The sign node and the traffic_sign tag of the way state different signs for the same direction. Please check on site or in street imagery which one is right and fix the node or the way tag.',
    'kind', c.kind,
    'node_sign', c.node_sign,
    'way_sign', c.way_sign,
    'way_id', c.way_id::text),
  '{}'::jsonb,
  c.geom,
  0
FROM
  "_trafficSigns_conflicts" c
  JOIN "trafficSigns" t ON t.id = c.sign_row_id;
