local maxspeed = require('topics.roads_bikelanes.maxspeed.maxspeed')
local HIGHWAYS = require('topics.helper.highway_classes')

--- Maxspeed of a bikelane, depending on whether it shares its space with motor traffic:
--- - Paths mapped as their own way get neither; their surroundings come from `adjoining_context`.
--- - `maxspeed`: cycling in the same space as motor traffic. The road's maxspeed applies to the
---   bikelane itself: the bikelane is the road (bicycle road, pedestrian zone), or a lane shared
---   with motor traffic (category `sharedWithMotorTraffic`, e.g. bus lane).
--- - `parent_maxspeed`: an own space next to motor traffic (category `onParentRoad`, e.g. a lane on
---   the carriageway, and every other side of a road, e.g. a track). The value is the speed of the
---   motor traffic beside it.
---@param object_tags OsmTags the road centerline
---@param transformed_tags OsmTags the bikelane
---@param category BikelaneCategory
---@return { maxspeed: number|nil, parent_maxspeed: number|nil }
local function derive_bikelane_maxspeed(object_tags, transformed_tags, category)
  local is_own_way = transformed_tags._side == 'self'
  if is_own_way and HIGHWAYS.path_classes[transformed_tags.highway] then return {} end

  local road_maxspeed = maxspeed(object_tags).maxspeed
  if category.sharedWithMotorTraffic then return { maxspeed = road_maxspeed } end
  if category.onParentRoad or not is_own_way then return { parent_maxspeed = road_maxspeed } end
  return { maxspeed = road_maxspeed }
end

return derive_bikelane_maxspeed
