local log = require('topics.helper.log')
local merge_table = require('topics.helper.merge_table')
local categorize_obstacle_points = require('topics.parking.obstacles.point.categorize_obstacle_points')
local LOG_ERROR = require('topics.parking.errors.parking_errors')
local result_tags = require('topics.parking.obstacles.helper.result_tags')

local db_table = osm2pgsql.define_table({
  name = '_parking_obstacle_points',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type', index='always' },
  columns = {
    { column = 'id',      type = 'text',      not_null = true },
    { column = 'tags',    type = 'jsonb' },
    { column = 'meta',    type = 'jsonb' },
    { column = 'geom',    type = 'point', projection = 5243, not_null = true },
  },
})

local function obstacle_points(object)
  if next(object.tags) == nil then return end

  local result = categorize_obstacle_points(object)
  if result.object then
    local row_data, rejected = result_tags(result)
    local row = merge_table({ geom = result.object:as_point() }, row_data)

    LOG_ERROR.SANITIZED_VALUE(result.object, row.geom, rejected, 'parking_obstacle_points')
    db_table:insert(row)
  end
end

return obstacle_points
