
local roads_table = osm2pgsql.define_table({
  name = 'roads',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

local roads_path_classes_table = osm2pgsql.define_table({
  name = 'roadsPathClasses',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

local bikelanes_table = osm2pgsql.define_table({
  name = 'bikelanes',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

local bikelanes_presence_table = osm2pgsql.define_table({
  name = 'bikelanesPresence',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

local bike_suitability_table = osm2pgsql.define_table({
  name = 'bikeSuitability',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

local routing_infra_table = osm2pgsql.define_table({
  name = 'routing',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true },
    -- Join keys live in `tags` like on every other rendering table.
    { expression = "(tags ->> 'parent_id')", method = 'btree' },
    { expression = "(tags ->> 'source_id')", method = 'btree' },
  }
})

-- Rows that `4_hide_network_noise.sql` moves out of `routing`. Lua never inserts here; the table
-- is defined so osm2pgsql empties it together with `routing` on every run.
-- The `_` prefix keeps it out of tiles and diffs (`utils/TableNames.lua`).
osm2pgsql.define_table({
  name = '_routing_discarded',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
    { column = 'discard_reason', type = 'text' },
  },
  indexes = {
    { column = 'id', method = 'btree' },
    { expression = "(tags ->> 'parent_id')", method = 'btree' },
  }
})

local todo_lines_table = osm2pgsql.define_table({
  name = 'todos_lines',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'source_table', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', not_null = true },
    { column = 'length', type = 'integer' },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = { 'id', 'source_table' }, method = 'btree', unique = true },
    { column = { 'tags' }, method = 'gin' },
    { column = { 'meta' }, method = 'gin' },
    { column = { 'length' }, method = 'btree' },
  }
})

-- Internal (leading `_`, not in tiles or exports): raw `traffic_sign*` values of the
-- `malformed_traffic_sign` todos, see `bikelanes/raw_traffic_signs.lua`.
local todo_traffic_sign_raw_table = osm2pgsql.define_table({
  name = '_todos_lines_traffic_sign_raw',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb', not_null = true },
  },
  indexes = {
    { column = { 'id' }, method = 'btree', unique = true },
  }
})


local highway_areas_table = osm2pgsql.define_table({
  name = 'highwayAreas',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'multipolygon', not_null = true },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true }
  }
})

---@class RoadsBikelanesTables
---@field roads_table Osm2pgsqlTable
---@field roads_path_classes_table Osm2pgsqlTable
---@field bikelanes_table Osm2pgsqlTable
---@field bikelanes_presence_table Osm2pgsqlTable
---@field bike_suitability_table Osm2pgsqlTable
---@field todo_lines_table Osm2pgsqlTable
---@field todo_traffic_sign_raw_table Osm2pgsqlTable
---@field highway_areas_table Osm2pgsqlTable

---@type RoadsBikelanesTables
return {
  roads_table = roads_table,
  roads_path_classes_table = roads_path_classes_table,
  bikelanes_table = bikelanes_table,
  bikelanes_presence_table = bikelanes_presence_table,
  bike_suitability_table = bike_suitability_table,
  routing_infra_table = routing_infra_table,
  todo_lines_table = todo_lines_table,
  todo_traffic_sign_raw_table = todo_traffic_sign_raw_table,
  highway_areas_table = highway_areas_table,
}
