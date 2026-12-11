local MAXSPEED_VALUES = require('topics.roads_bikelanes.maxspeed.maxspeed_values')

local SPEED_TAGS = { 'maxspeed:forward', 'maxspeed:backward', 'maxspeed' }

---@param tags OsmTags
---@return number|nil, string|nil, string|nil
local function maxspeed_direct(tags)
  local maxspeed = nil
  local source = nil
  local confidence = nil

  for _, tag in ipairs(SPEED_TAGS) do
    if tags[tag] then
      local val = tags[tag] == 'walk' and MAXSPEED_VALUES.walk or tonumber(tags[tag])

      if val ~= nil and (maxspeed == nil or val > maxspeed) then
        maxspeed = val
        source = tag:gsub(':', '_') .. '_tag'
        confidence = 'high'
      end
    end
  end

  return maxspeed, source, confidence
end

return maxspeed_direct
