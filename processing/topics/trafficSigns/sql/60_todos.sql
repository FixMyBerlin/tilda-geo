-- WHAT IT DOES:
-- Writes the hint `trafficsign_conflict_node_vs_way` (priority 1) into `todos_lines`: one row per way with a
-- main-sign conflict, a sign node and the way disagree in the same direction. A way that already has a row
-- (`roads`, `bikelanes`) gets the key merged into its tags; other ways get a new row with `source_table`
-- `trafficSigns`. The hint is shown only in `todos_lines`: `roads` and `bikelanes` are not changed.
-- Reruns remove the key of the earlier run first. Without `todos_lines` (a topic run on a fresh database) the
-- step is skipped.
-- INPUT: `_trafficSigns_conflicts` (kind), `_trafficSigns_highways` (geom 5243, meta), `todos_lines` (optional)
-- OUTPUT: `todos_lines` (geom 3857)

SELECT
  to_regclass('public.todos_lines') IS NOT NULL AS has_todos_lines
\gset

\if :has_todos_lines
  -- 1. Remove the key of an earlier run. Rows that only carried it are removed as well.
  UPDATE
    todos_lines
  SET
    tags = tags - 'trafficsign_conflict_node_vs_way'
  WHERE
    tags ? 'trafficsign_conflict_node_vs_way';

  DELETE FROM todos_lines
  WHERE
    source_table = 'trafficSigns'
    AND tags = '{}'::jsonb;

  -- 2. Ways with a main-sign conflict.
  CREATE TEMP TABLE _trafficSigns_hint_ways AS
  SELECT DISTINCT
    c.way_id
  FROM
    "_trafficSigns_conflicts" c
  WHERE
    c.kind = 'main_sign';

  -- 3. Merge into the rows of the way, if there are any.
  UPDATE
    todos_lines t
  SET
    tags = t.tags || '{"trafficsign_conflict_node_vs_way": "prio1"}'::jsonb
  FROM
    _trafficSigns_hint_ways w
  WHERE
    t.id = 'way/' || w.way_id;

  -- 4. New rows for the other ways.
  INSERT INTO todos_lines (id, source_table, osm_type, osm_id, tags, meta, geom, length, minzoom)
  SELECT
    'way/' || w.way_id,
    'trafficSigns',
    'W',
    w.way_id,
    '{"trafficsign_conflict_node_vs_way": "prio1"}'::jsonb,
    h.meta,
    ST_Transform(h.geom, 3857),
    floor(ST_Length(h.geom))::int,
    0
  FROM
    _trafficSigns_hint_ways w
    JOIN "_trafficSigns_highways" h ON h.way_id = w.way_id
  WHERE
    NOT EXISTS (
      SELECT
        1
      FROM
        todos_lines t
      WHERE
        t.id = 'way/' || w.way_id);

  DROP TABLE _trafficSigns_hint_ways;
\else
  \echo 'trafficSigns: 60_todos skipped, todos_lines does not exist'
\endif
