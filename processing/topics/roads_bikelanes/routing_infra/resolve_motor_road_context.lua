local maxspeed = require('topics.roads_bikelanes.maxspeed.maxspeed')
local adjoining_context = require('topics.roads_bikelanes.pseudo_tags_sidepath.adjoining_context')
local HIGHWAYS = require('topics.helper.highway_classes')

--- Option 1 motor-road context for factor_motor_traffic.
---@param segment { source_table: string, side: SideKey|nil, tags: OsmTags }
---@param context RoadsBikelanesWayContext
---@return MotorRoadContext
local function resolve_motor_road_context(segment, context)
  local tags = segment.tags
  local object_tags = context.object_tags
  local result = {}

  if segment.source_table == 'bikelanes' then
    -- Self rows follow bikelanes (CSV/:of). Left/right lanes lie on the parent road, so the
    -- motor traffic beside them is that road: use its class and speed, which bikelanes keeps as
    -- `parent_road` / `parent_maxspeed`. A router then reads one key on every bike edge.
    result.sidepath = 'yes'
    local is_lane = segment.side == 'left' or segment.side == 'right'
    result.adjoining_road = tags.adjoining_road or (is_lane and tags.parent_road or nil)
    -- bikelanes sets `parent_maxspeed` on own space next to motor traffic and `maxspeed` where
    -- cycling shares the space of motor traffic, see `derive_bikelane_maxspeed`.
    result.adjoining_maxspeed = tags.adjoining_maxspeed or tags.parent_maxspeed
    result.maxspeed = tags.maxspeed
    return result
  end

  if HIGHWAYS.path_classes[tags.highway] or HIGHWAYS.sidepath_highway_classes[tags.highway] then
    result.sidepath = adjoining_context.has_sidepath_context(object_tags, tags) and 'yes' or 'no'
    local adjoining = adjoining_context.derive_adjoining_context(object_tags, tags)
    result.adjoining_road = adjoining.adjoining_road
    result.adjoining_maxspeed = adjoining.adjoining_maxspeed
    return result
  end

  local ms = maxspeed(tags)
  result.maxspeed = ms.maxspeed
  return result
end

return resolve_motor_road_context
