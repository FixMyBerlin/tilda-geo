\timing on

\echo 'trafficSigns: 10_segments'
\i '/processing/topics/trafficSigns/sql/10_segments.sql'

\echo 'trafficSigns: 15_node_direction'
\i '/processing/topics/trafficSigns/sql/15_node_direction.sql'

-- remove `offset` from tags
UPDATE
  "trafficSigns"
SET
  tags = tags - 'offset';

\echo 'trafficSigns: 20_derived_points'
\i '/processing/topics/trafficSigns/sql/20_derived_points.sql'

\echo 'trafficSigns: 40_merge'
\i '/processing/topics/trafficSigns/sql/40_merge.sql'

\echo 'trafficSigns: 50_output'
\i '/processing/topics/trafficSigns/sql/50_output.sql'

-- Zone areas are written by the weekend topic `trafficSignZones`. The table is only created here, so the
-- tile source does not fail before the first weekend run. Existing rows are never touched.
CREATE TABLE IF NOT EXISTS "trafficSignZones" (
  id text NOT NULL,
  tags jsonb,
  meta jsonb,
  geom geometry(MultiPolygon, 3857),
  minzoom integer NOT NULL
);

CREATE INDEX IF NOT EXISTS "trafficSignZones_minzoom_geom_idx" ON "trafficSignZones" USING gist (minzoom, geom);

CREATE UNIQUE INDEX IF NOT EXISTS "trafficSignZones_id_idx" ON "trafficSignZones" (id);

\echo 'trafficSigns: 60_todos'
\i '/processing/topics/trafficSigns/sql/60_todos.sql'

\echo 'trafficSigns: 70_summary'
\i '/processing/topics/trafficSigns/sql/70_summary.sql'

-- Staging that nothing reads after the summary. The segment tables and `_trafficSigns_highways` stay: topic
-- `trafficSignZones` reads them.
DROP TABLE IF EXISTS "_trafficSigns_derived_way";

DROP TABLE IF EXISTS "_trafficSigns_derived_suppressed";

DROP TABLE IF EXISTS "_trafficSigns_conflicts";

DROP TABLE IF EXISTS "_trafficSigns_node_placement";

DROP TABLE IF EXISTS "_trafficSigns_grouped";

DROP TABLE IF EXISTS "_trafficSigns_node_way";

DROP TABLE IF EXISTS "_trafficSigns_road_nodes";

DROP FUNCTION IF EXISTS "_trafficSigns_sign_family"(text);

DROP FUNCTION IF EXISTS "_trafficSigns_main_sign"(text);
