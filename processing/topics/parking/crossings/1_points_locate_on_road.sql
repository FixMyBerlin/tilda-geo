DO $$ BEGIN RAISE NOTICE 'START locating obstacle points on kerb at %', clock_timestamp() AT TIME ZONE 'Europe/Berlin'; END $$;

DROP TABLE IF EXISTS _parking_crossing_points_located;

CREATE TABLE _parking_crossing_points_located AS
SELECT
  -- Known limit: a way that visits the same crossing node twice gives two rows with this id, and the
  -- unique index `parking_cutouts_id_idx` then stops the parking run. Berlin and Brandenburg have no such
  -- way, all of Germany about 10 (2026-12). Add `nrm.idx` to the id once parking runs in such an area.
  p.id || nrm.way_id AS id,
  p.tags ->> 'side' AS side,
  nrm.idx,
  nrm.way_id,
  p.osm_id,
  p.osm_type,
  p.tags,
  p.meta,
  p.geom
FROM
  _parking_crossing_points p
  JOIN _parking_node_road_mapping nrm ON p.osm_id = nrm.node_id;

-- MISC
ALTER TABLE _parking_crossing_points_located
ALTER COLUMN geom TYPE geometry (Geometry, 5243) USING ST_SetSRID (geom, 5243);

DO $$ BEGIN RAISE NOTICE 'END locating obstacle points on kerb at %', clock_timestamp() AT TIME ZONE 'Europe/Berlin'; END $$;
