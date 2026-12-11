local maxspeed_direct = require('topics.roads_bikelanes.maxspeed.maxspeed_direct')
local maxspeed_from_type = require('topics.roads_bikelanes.maxspeed.maxspeed_from_type')
local maxspeed_inferred = require('topics.roads_bikelanes.maxspeed.maxspeed_inferred')
local maxspeed_conditional = require('topics.roads_bikelanes.maxspeed.maxspeed_conditional')
local merge_table = require('topics.helper.merge_table')

-- Try to find maxspeed information in the following order:
-- 1. `maxspeed` tag (also looking at `maxspeed:forward` and `maxspeed:backward`)
-- 2. type of the limit (zone, urban/rural, …) from several keys
-- 3. kind of road (bicycle road, highway type)
-- 4. TODO: intersecting landuse via SQL, see https://github.com/FixMyBerlin/atlas-geo/pull/28
-- `maxspeed` is the speed on workdays during the day. A `maxspeed:conditional` rule for that time
-- replaces it; the other speed goes to `maxspeed_conditional`, also the speed of a direction that is
-- always slower, see `maxspeed_conditional.lua`.
---@param object_tags OsmTags
---@param rejected OsmTags|nil records `*:conditional` values that can not be read
---@return table
local function maxspeed(object_tags, rejected)
  local tags = object_tags
  local result_tags = {}

  local speed, source, confidence = maxspeed_direct(tags)
  if speed == nil then
    speed, source, confidence = maxspeed_from_type(tags)
  end
  if speed == nil then
    speed, source, confidence = maxspeed_inferred(tags)
  end

  local conditional = maxspeed_conditional(tags, speed)
  if conditional.day_from_rule and conditional.maxspeed ~= speed then
    if conditional.maxspeed == 'none' then
      speed, source, confidence = nil, nil, nil
    else
      speed, source, confidence = conditional.maxspeed, 'maxspeed_conditional_tag', 'high'
    end
  end

  result_tags.maxspeed = speed
  if speed ~= nil then
    result_tags.maxspeed_source = source
    result_tags.maxspeed_confidence = confidence
  end
  result_tags.maxspeed_conditional = conditional.maxspeed_conditional
  result_tags.maxspeed_conditional_category = conditional.maxspeed_conditional_category
  result_tags.maxspeed_conditional_direction = conditional.maxspeed_conditional_direction
  result_tags.maxspeed_details = conditional.maxspeed_details
  if rejected then merge_table(rejected, conditional.invalid_tags) end

  return result_tags
end

return maxspeed
