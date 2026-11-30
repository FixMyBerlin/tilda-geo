local maxspeed = require('topics.roads_bikelanes.maxspeed.maxspeed')

--- Maxspeed of a bikelane, depending on how it relates to the road:
--- - `parent_maxspeed`: a side of a road (lane, track). The value is the speed of the motor
---   traffic beside it.
---@param object_tags OsmTags the road centerline
---@param transformed_tags OsmTags the bikelane
---@param category BikelaneCategory
---@return { maxspeed: number|nil, parent_maxspeed: number|nil }
local function derive_bikelane_maxspeed(object_tags, transformed_tags, category)
  if transformed_tags._side == 'self' then return {} end
  return { parent_maxspeed = maxspeed(object_tags).maxspeed }
end

return derive_bikelane_maxspeed
