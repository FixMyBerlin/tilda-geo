local log = require('topics.helper.log')
local merge_table = require('topics.helper.merge_table')
local categorize_crossing_line = require('topics.parking.crossings.lines.categorize_crossing_line')
local LOG_ERROR = require('topics.parking.errors.parking_errors')
local result_tags = require('topics.parking.crossings.helper.result_tags')

local db_table = osm2pgsql.define_table({
  name = '_parking_crossing_lines',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type', index='always' },
  columns = {
    { column = 'id',      type = 'text',      not_null = true },
    { column = 'tags',    type = 'jsonb' },
    { column = 'meta',    type = 'jsonb' },
    { column = 'geom',    type = 'linestring', projection = 5243, not_null = true },
  },
})

local ncm = osm2pgsql.define_table({
  name = '_parking_node_crossing_mapping',
  ids = { type = 'way', id_column = 'way_id',  index='always' },
  columns = {
    { column = 'node_id',      type = 'bigint',      not_null = true },
  },
  indexes = {
    { column = 'node_id', method = 'btree'},
    { column = 'way_id', method = 'btree'},
  }
})

-- NOTE: This is unused ATM.
-- See https://github.com/FixMyBerlin/private-issues/issues/2557 for more.
-- We leave it in because it is fast and it's easier to evaluate the linked issue based on the data.
-- TOOD: Once used, remove the 'UNUSED_' from the category ID.
--
local function crossing_lines(object)
  if object.is_closed then return end
  if next(object.tags) == nil then return end

  local result = categorize_crossing_line(object)
  if result.object then
    local row_data, rejected = result_tags(result)
    local row = merge_table({ geom = result.object:as_linestring() }, row_data)

    LOG_ERROR.SANITIZED_VALUE(result.object, row.geom, rejected, 'parking_crossing_lines')
    db_table:insert(row)

    for _, node_id in ipairs(object.nodes) do
      ncm:insert({node_id = node_id})
    end
  end
end

return crossing_lines
