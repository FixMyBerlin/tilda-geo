local MAXSPEED_VALUES = require('topics.roads_bikelanes.maxspeed.maxspeed_values')

-- The OSM values that name a type of speed limit, translated into the TILDA types of
-- `maxspeed_values`. The keys mix their spellings (`DE:zone30`, `DE:zone:30`, `DE:30`, …), so one
-- table serves all of them. Checked against Taginfo Germany (2026-11).
local TYPE_BY_OSM_VALUE = {
  ['DE:urban'] = 'urban',
  ['DE:rural'] = 'rural',
  ['DE:zone50'] = 'zone50',
  ['DE:zone:50'] = 'zone50',
  ['DE:50'] = 'zone50',
  ['DE:zone30'] = 'zone30',
  ['DE:zone:30'] = 'zone30',
  ['DE:30'] = 'zone30',
  ['30'] = 'zone30',
  ['DE:zone20'] = 'zone20',
  ['DE:zone:20'] = 'zone20',
  ['DE:20'] = 'zone20',
  ['20'] = 'zone20',
  ['DE:zone10'] = 'zone10',
  ['DE:zone:10'] = 'zone10',
  ['DE:10'] = 'zone10',
  ['10'] = 'zone10',
  ['DE:bicycle_road'] = 'bicycle_road',
  ['DE:bicycle_zone'] = 'bicycle_road',
  ['DE:living_street'] = 'walk',
  ['DE:walk'] = 'walk',
}

-- Keys that name the type, lowest priority first: a later key wins.
local TYPE_KEYS = { 'maxspeed', 'maxspeed:type', 'zone:maxspeed', 'source:maxspeed' }

-- The speed of a typed limit is derived, not tagged as a number, so its confidence is medium.
---@param tags OsmTags
---@return number|nil, string|nil, string|nil
local function maxspeed_from_type(tags)
  local type = nil
  for _, key in ipairs(TYPE_KEYS) do
    type = TYPE_BY_OSM_VALUE[tags[key]] or type
  end
  if type == nil then return nil, nil, nil end

  local source = (type == 'urban' or type == 'rural') and 'urban_rural' or 'zone'
  return MAXSPEED_VALUES[type], source, 'medium'
end

return maxspeed_from_type
