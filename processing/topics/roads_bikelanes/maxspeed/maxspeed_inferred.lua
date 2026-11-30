local MAXSPEED_VALUES = require('topics.roads_bikelanes.maxspeed.maxspeed_values')
local is_bicycle_road = require('topics.roads_bikelanes.helper.is_bicycle_road')

local highway_speeds = {
  ['living_street'] = MAXSPEED_VALUES.walk,
  ['pedestrian'] = MAXSPEED_VALUES.walk,
}

-- Speeds that follow from the kind of road, for roads without any maxspeed tag
---@param tags OsmTags
---@return number|nil, string|nil, string|nil
local function maxspeed_inferred(tags)
  if is_bicycle_road(tags) then
    return MAXSPEED_VALUES.bicycle_road, 'inferred_from_bicycle_road', 'high'
  end
  if highway_speeds[tags.highway] then
    return highway_speeds[tags.highway], 'inferred_from_highway', 'high'
  end
  return nil, nil, nil
end

return maxspeed_inferred
