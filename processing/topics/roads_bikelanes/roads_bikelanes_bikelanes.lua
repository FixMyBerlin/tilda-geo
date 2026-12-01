local bikelane_generalization = require('topics.roads_bikelanes.bikelanes.bikelane_generalization')
local merge_table = require('topics.helper.merge_table')
local extract_public_tags = require('topics.helper.extract_public_tags')
local default_id = require('topics.helper.default_id')
local roads_bikelanes_tables = require('topics.roads_bikelanes.roads_bikelanes_tables')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local LINE_DIRECTION = require('topics.roads_bikelanes.helper.line_direction')
local reverse_linestring = require('topics.roads_bikelanes.routing_infra.reverse_linestring')
local pseudo_route_relations = require('topics.roads_bikelanes.route_relations.pseudo_route_relations')
local LOG_ERROR = require('topics.roads_bikelanes.roads_bikelanes_errors')

local bikelanes_table = roads_bikelanes_tables.bikelanes_table
local bikelanes_presence_table = roads_bikelanes_tables.bikelanes_presence_table
local todo_lines_table = roads_bikelanes_tables.todo_lines_table
local todo_traffic_sign_raw_table = roads_bikelanes_tables.todo_traffic_sign_raw_table

---@param context RoadsBikelanesWayContext
local function roads_bikelanes_bikelanes(context)
  ---@type ObjectMeta
  local object_meta = context.object_meta
  ---@type OsmTags
  local object_tags = context.object_tags
  local object_geom = context.object_geom
  ---@type SharedResultTags
  local shared_result_tags = context.shared_result_tags
  ---@type table[]
  local cycleways = context.cycleways
  ---@type CyclewayPresence|nil
  local cycleway_presence = context.cycleway_presence

  for _, cycleway in ipairs(cycleways) do
    if cycleway._infrastructureExists then
      local result_tags = {
        name = shared_result_tags.name,
        road = shared_result_tags.road,
        length = shared_result_tags.length,
        mapillary_coverage = object_tags.mapillary_coverage,
        mapillary = cycleway.mapillary or shared_result_tags.mapillary,
        mapillary_forward = cycleway.mapillary_forward or shared_result_tags.mapillary_forward,
        mapillary_backward = cycleway.mapillary_backward or shared_result_tags.mapillary_backward,
        mapillary_traffic_sign = cycleway.mapillary_traffic_sign or shared_result_tags.mapillary_traffic_sign,
        description = SANITIZE_TAGS.safe_string(cycleway.description) or shared_result_tags.description,
        operator_type = shared_result_tags.operator_type,
        informal = shared_result_tags.informal,
        lit = shared_result_tags.lit,
        covered = shared_result_tags.covered,
        parent_road = cycleway.parent_road,
        _is_sidepath = object_tags._is_sidepath,
        _in_settlement_area = object_tags._in_settlement_area,
        route_relations = pseudo_route_relations(object_tags, cycleway._id),
      }
      local meta = object_meta

      -- Geometry stays on the road centerline. Lines point in the riding direction
      -- (see `LINE_DIRECTION.bikelane_reversed`).
      local tags = merge_table(extract_public_tags(cycleway), result_tags)
      LOG_ERROR.SANITIZED_VALUE(object_tags._type, object_tags._id, object_geom, cycleway._replaced_tags, 'bikelanes')
      local geom = object_geom
      if cycleway._line_reversed then
        geom = reverse_linestring(object_geom)
        if cycleway._side == 'self' then
          tags = LINE_DIRECTION.swap_way_tags(tags)
        else
          tags = LINE_DIRECTION.swap_lane_tags(tags)
        end
      end

      bikelanes_table:insert({
        id = cycleway._id,
        tags = tags,
        meta = meta,
        geom = geom,
        minzoom = bikelane_generalization(object_tags, result_tags)
      })

      if next(cycleway._todo_list) ~= nil then
        local todo_meta = {
          todos = cycleway.todos,
          category = cycleway.category,
          mapillary_coverage = object_tags.mapillary_coverage,
        }
        todo_lines_table:insert({
          id = cycleway._id,
          source_table = 'bikelanes',
          tags = cycleway._todo_list,
          meta = merge_table(todo_meta, meta),
          length = math.floor(result_tags.length),
          geom = object_geom,
          minzoom = 0
        })

        -- Only for the way itself: a side lane reads its sign from a prefixed key like `cycleway:left:traffic_sign`.
        local is_self = cycleway._id == default_id({ type = object_tags._type, id = object_tags._id })
        if is_self and cycleway._todo_list.malformed_traffic_sign and context.raw_traffic_sign_tags then
          todo_traffic_sign_raw_table:insert({
            id = cycleway._id,
            tags = context.raw_traffic_sign_tags,
          })
        end
      end
    end
  end

  if cycleway_presence == nil then return end

  local has_expected_presence =
    cycleway_presence.bikelane_left ~= 'not_expected' or
    cycleway_presence.bikelane_right ~= 'not_expected' or
    cycleway_presence.bikelane_self ~= 'not_expected'

  if not has_expected_presence then return end

  local presence_geom, presence_tags = LINE_DIRECTION.way_line(object_tags, object_geom, cycleway_presence)
  bikelanes_presence_table:insert({
    id = default_id({ type = object_tags._type, id = object_tags._id }),
    tags = presence_tags,
    meta = object_meta,
    geom = presence_geom,
    minzoom = 0
  })
end

return roads_bikelanes_bikelanes
