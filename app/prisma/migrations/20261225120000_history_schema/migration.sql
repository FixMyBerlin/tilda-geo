-- The schema `history` holds data that processing collects night by night and that nobody can rebuild, see docs/FeatureHistory.md.
-- `IF NOT EXISTS`: `prisma migrate reset` drops only the schema `prisma` and then runs this again.
CREATE SCHEMA IF NOT EXISTS history;

-- Processing creates the extension as well, but a new database runs the migrations first.
CREATE EXTENSION IF NOT EXISTS postgis SCHEMA public;

-- One row per version of an object. The version on date D: `valid_from <= D AND (valid_to IS NULL OR valid_to > D)`.
CREATE TABLE IF NOT EXISTS history.features (
  -- `bikelanes` or `schools`. An `id` is only unique within a dataset.
  dataset TEXT NOT NULL,
  id TEXT NOT NULL,
  -- Both are the date of the OSM data in which the version was seen first and no longer.
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  -- Why this version started. `initial`: first run, `moved`: only the geometry changed.
  change TEXT NOT NULL CHECK (change IN ('initial', 'created', 'changed', 'moved')),
  -- Why it ended, empty as long as it is valid. `changed`: the next row of this id follows. `deleted`: the object is gone.
  -- `rules`: it is gone although nobody edited the OSM object, so our own rules or a neighbor removed it.
  ended_by TEXT CHECK (ended_by IN ('changed', 'deleted', 'rules')),
  -- `false`: nobody edited the OSM object since the run before, so our own rules or a neighbor caused the change.
  osm_edited BOOLEAN NOT NULL,
  osm_updated_at TIMESTAMPTZ,
  changeset_id BIGINT,
  -- The name can change, the id of the OSM account stays.
  osm_user_id BIGINT,
  osm_user_name TEXT,
  -- Who deleted the object, from the OSM API. Empty until the API answered.
  deleted_at TIMESTAMPTZ,
  deleted_changeset_id BIGINT,
  deleted_osm_user_id BIGINT,
  deleted_osm_user_name TEXT,
  tags JSONB NOT NULL,
  geom public.geometry(Geometry, 3857) NOT NULL,
  CHECK ((valid_to IS NULL) = (ended_by IS NULL))
);

-- Each object has one valid version at most.
CREATE UNIQUE INDEX IF NOT EXISTS features_valid_idx ON history.features (dataset, id) WHERE valid_to IS NULL;

-- For /api/feature-history/$dataset.
CREATE INDEX IF NOT EXISTS features_osm_edited_idx ON history.features (dataset, osm_updated_at) WHERE osm_edited;
CREATE INDEX IF NOT EXISTS features_deleted_idx ON history.features (dataset, deleted_at) WHERE ended_by = 'deleted';
