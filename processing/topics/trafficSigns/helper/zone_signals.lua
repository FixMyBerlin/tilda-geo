local ZONE_SIGNS = require('topics.trafficSigns.helper.zone_signs')
local sanitize_string = require('topics.helper.sanitize_string')

local speed_by_type = { ['DE:zone30'] = '30', ['DE:zone20'] = '20', ['DE:zone10'] = '10' }
local speed_by_zone = {
  ['DE:30'] = '30', ['30'] = '30', ['DE:20'] = '20', ['20'] = '20', ['DE:10'] = '10', ['10'] = '10',
}
local speed_by_source = {
  ['DE:zone:30'] = '30', ['DE:zone30'] = '30',
  ['DE:zone:20'] = '20', ['DE:zone20'] = '20',
  ['DE:zone:10'] = '10', ['DE:zone10'] = '10',
}

---@param slots { forward: string|nil, backward: string|nil }
---@param zone_class string
---@return boolean
local function has_zone_class(slots, zone_class)
  return ZONE_SIGNS.has_class(slots.forward, zone_class) or ZONE_SIGNS.has_class(slots.backward, zone_class)
end

local zone_speeds = { ['10'] = true, ['20'] = true, ['30'] = true }

--- Speed of the zone sign 274.1 on the way: `274.1-20` and `274.1[20]` state it, the plain sign means 30.
---@param slots { forward: string|nil, backward: string|nil }
---@return string|nil
local function speed_from_zone_sign(slots)
  if not has_zone_class(slots, 'speed') then return nil end
  for _, value in pairs({ slots.forward, slots.backward }) do
    local speed = value:match('274%.1%-(%d+)') or value:match('274%.1%[(%d+)%]')
    if speed ~= nil and zone_speeds[speed] then return speed end
  end
  return '30'
end

local no_parking_zone = { no = true, none = true }
local max_parking_zone_length = 64

--- The name of the parking zone from `zone:parking`, sanitized; it becomes part of a public value and id.
--- `no` and `none` state that there is no zone. `/` separates the parts of the area id, so it is replaced.
---@param value string|nil
---@return string|nil
local function parking_zone_name(value)
  if value == nil or no_parking_zone[value] then return nil end
  local name = sanitize_string(value):gsub('/', '-'):match('^%s*(.-)%s*$')
  if name == '' then return nil end
  return name:sub(1, max_parking_zone_length)
end

--- The speed limit is stated by a sign along the road (`maxspeed:type=sign`, `source:maxspeed=sign`), so the
--- way is not part of a zone.
---@param tags table
---@return boolean
local function speed_by_sign(tags)
  return tags['maxspeed:type'] == 'sign' or tags['source:maxspeed'] == 'sign'
end

local assumed_speed_by_maxspeed = { [10] = '10', [20] = '20', [30] = '30' }
local assumed_speed_highways = { residential = true, living_street = true, unclassified = true }

--- Speed of a residential-type way without a zone signal: its plain `maxspeed` tag, when that is 30, 20 or 10,
--- and no sign states it.
---@param tags table
---@return string|nil
local function assumed_speed(tags)
  if not assumed_speed_highways[tags.highway] or tags.maxspeed == nil or speed_by_sign(tags) then return nil end
  return assumed_speed_by_maxspeed[tonumber(tags.maxspeed)]
end

--- Which zones a way belongs to, from every tag that states it (zone tags, the highway class,
--- the zone sign on the way). A way can be in several zones at once.
--- `speed_source` is `tag` when a zone signal states the speed, `maxspeed` when the speed is only assumed.
---@param tags table
---@param slots { forward: string|nil, backward: string|nil }
--- `speed_limit` is the plain `maxspeed` as a whole number, `speed_by_sign` whether a sign along the road states it.
---@return { speed: string|nil, speed_source: string|nil, speed_limit: integer|nil, speed_by_sign: boolean, bicycle: boolean, living: boolean, pedestrian: boolean, parking: string|nil }
local function zone_signals(tags, slots)
  local speed = speed_by_type[tags['maxspeed:type']]
    or speed_by_zone[tags['zone:maxspeed']]
    or speed_by_source[tags['source:maxspeed']]
    or speed_from_zone_sign(slots)
  local speed_source = nil
  if speed ~= nil then
    speed_source = 'tag'
  else
    speed = assumed_speed(tags)
    if speed ~= nil then speed_source = 'maxspeed' end
  end

  local parking = parking_zone_name(tags['zone:parking'])
  if parking == nil and has_zone_class(slots, 'parking') then
    parking = 'yes'
  end

  local speed_limit = tonumber(tags.maxspeed)
  if speed_limit ~= nil and speed_limit ~= math.floor(speed_limit) then speed_limit = nil end

  return {
    speed = speed,
    speed_source = speed_source,
    speed_limit = speed_limit and math.floor(speed_limit) or nil,
    speed_by_sign = speed_by_sign(tags),
    bicycle = tags['source:maxspeed'] == 'DE:bicycle_zone' or has_zone_class(slots, 'bicycle'),
    living = tags.highway == 'living_street' or has_zone_class(slots, 'living'),
    pedestrian = tags.highway == 'pedestrian' or has_zone_class(slots, 'pedestrian'),
    parking = parking,
  }
end

return zone_signals
