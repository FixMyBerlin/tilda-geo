-- WHAT IT DOES:
-- Derive sign points on the road network for signs that no sign node carries. A point lies 8 m into a
-- segment (at most a third of its length) and faces the traffic that enters the segment there.
-- * Way sign (not a zone sign): one point at every segment end where traffic may enter and the sign
--   starts, that is at an intersection (three or more road legs) or where no neighbouring segment that
--   leads into the node carries the same sign leaving it. Dead ends get none. A zone sign gets no point:
--   the zone area shows where the zone starts (topic `trafficSignZones`).
-- INPUT: `_trafficSigns_segments` (linestring 5243), `_trafficSigns_segment_ends`
-- OUTPUT: `_trafficSigns_derived_way`; `id` is the output id of the point. A way that visits a node twice
--   gives two points with the same base id; those get the vertex index of the way appended to tell them apart.

-- 1. Way signs: the sign of the entering direction at the segment end.
DROP TABLE IF EXISTS "_trafficSigns_derived_way";

CREATE TABLE "_trafficSigns_derived_way" AS
WITH entries AS (
  SELECT
    e.segment_id,
    e.way_id,
    e.slot,
    e.node_id,
    e.sign,
    e.at_end,
    CASE WHEN e.at_end THEN s.idx_to ELSE s.idx_from END AS vertex_idx,
    s.geom AS line,
    -- A segment of length 0 gets no point.
    CASE WHEN ST_Length(s.geom) > 0 THEN LEAST(8 / ST_Length(s.geom), 0.33) END AS frac
  FROM
    "_trafficSigns_segment_ends" e
    JOIN "_trafficSigns_segments" s ON s.id = e.segment_id
  WHERE
    e.sign IS NOT NULL
    AND e.sign <> 'none'
    AND e.can_enter
    AND e.degree >= 2
    AND NOT e.sign_is_zone
    AND (
      e.degree >= 3
      OR NOT EXISTS (
        -- the sign only continues: the neighbour that leads into this node carries the same sign
        SELECT
          1
        FROM
          "_trafficSigns_segment_ends" o
        WHERE
          o.node_id = e.node_id
          AND o.segment_id <> e.segment_id
          AND o.sign_leaving = e.sign)))
SELECT
  CASE WHEN COUNT(*) OVER (PARTITION BY p.base_id) > 1 THEN p.base_id || '/' || p.vertex_idx ELSE p.base_id END AS id,
  p.segment_id,
  p.way_id,
  p.slot,
  p.node_id,
  p.sign,
  p.point AS geom,
  (ROUND(DEGREES(ST_Azimuth(p.point, CASE WHEN p.at_end THEN ST_EndPoint(p.line) ELSE ST_StartPoint(p.line) END)))::int + 360) % 360 AS direction
FROM (
  SELECT
    en.*,
    'way/' || en.way_id || '/' || en.node_id || '/' || en.slot AS base_id,
    ST_LineInterpolatePoint(en.line, CASE WHEN en.at_end THEN 1 - en.frac ELSE en.frac END) AS point
  FROM
    entries en) p
WHERE
  p.point IS NOT NULL;

CREATE UNIQUE INDEX ON "_trafficSigns_derived_way" (id);

ANALYZE "_trafficSigns_derived_way";
