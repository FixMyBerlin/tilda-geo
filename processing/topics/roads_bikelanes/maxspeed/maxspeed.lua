local maxspeed_direct = require('topics.roads_bikelanes.maxspeed.maxspeed_direct')
local maxspeed_from_type = require('topics.roads_bikelanes.maxspeed.maxspeed_from_type')
local maxspeed_inferred = require('topics.roads_bikelanes.maxspeed.maxspeed_inferred')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Try to find maxspeed information in the following order:
-- 1. `maxspeed` tag (also looking at `maxspeed:forward` and `maxspeed:backward`)
-- 2. type of the limit (zone, urban/rural, …) from several keys
-- 3. kind of road (bicycle road, highway type)
-- 4. TODO: intersecting landuse via SQL, see https://github.com/FixMyBerlin/atlas-geo/pull/28
---@param object_tags OsmTags
---@return table
local function maxspeed(object_tags)
  local tags = object_tags
  local result_tags = {}

  local speed, source, confidence = maxspeed_direct(tags)
  if speed == nil then
    speed, source, confidence = maxspeed_from_type(tags)
  end
  if speed == nil then
    speed, source, confidence = maxspeed_inferred(tags)
  end

  result_tags['osm_maxspeed:backward'] = SANITIZE_TAGS.safe_string(tags['maxspeed:backward'])
  result_tags['osm_maxspeed:forward'] = SANITIZE_TAGS.safe_string(tags['maxspeed:forward'])
  result_tags['osm_maxspeed:conditional'] = SANITIZE_TAGS.safe_string(tags['maxspeed:conditional'])
  result_tags.maxspeed = speed
  if speed ~= nil then
    result_tags.maxspeed_source = source
    result_tags.maxspeed_confidence = confidence
  end

  return result_tags
end

return maxspeed
