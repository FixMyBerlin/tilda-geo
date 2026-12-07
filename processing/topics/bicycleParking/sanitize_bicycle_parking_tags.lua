local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local AMENITY_KINDS = require('topics.bicycleParking.helper.amenity_kinds')

local YES_NO = { 'yes', 'no' }

--- `<amenity>:position` keys (e.g. `small_electric_vehicle_parking:position`), built once.
---@type table<string, string>
local AMENITY_POSITION_KEYS = {}
for amenity in pairs(AMENITY_KINDS) do
  AMENITY_POSITION_KEYS[amenity] = amenity .. ':position'
end

local POSITION_CHECK = SANITIZE_TAGS.check({
  -- Grouped as in the position proposal (https://wiki.openstreetmap.org/wiki/Proposal:Position_of_bicycle_parking_facilities_and_other_street_furniture).
  allowed = {
    -- Pedestrian space
    'sidewalk', 'grass_verge', 'kerb_extension', 'pedestrian_area',
    -- Roadway
    'lane', 'street_side', 'shoulder', 'traffic_island', 'parklet',
    -- Off street
    'park', 'school_ground', 'playground', 'parking_lot', 'parking', 'driveway',
    -- Fallbacks
    'private_property', 'public_property',
  },
})

local COVERED_CHECK = SANITIZE_TAGS.check({
  allowed = { 'yes', 'no', 'partial' },
})
local FEE_CHECK = SANITIZE_TAGS.check({
  allowed = YES_NO,
})

-- All sanitizers of the bicycle parking result tags: shared ones first, then the bicycle parking allowlists.
local SANITIZE_BICYCLE_PARKING = {
  -- shared
  safe_string = SANITIZE_TAGS.safe_string,
  mapillary_ids = SANITIZE_TAGS.mapillary_ids,
  traffic_sign = SANITIZE_TAGS.traffic_sign,
  operator_type = SANITIZE_TAGS.operator_type,
  indoor = SANITIZE_TAGS.indoor,
  surface = SANITIZE_TAGS.surface,

  -- bicycle parking
  access = SANITIZE_TAGS.allowlist({
    key = 'access',
    allowed = { 'yes', 'private', 'permissive', 'customers', 'members', 'no' },
  }),

  --- nil preserves implicit-default behaviour (`implicit_no`).
  ---@type Sanitizer
  covered = function(tags, rejected)
    if tags.covered == nil then
      return 'implicit_no'
    end
    return COVERED_CHECK(tags.covered, 'covered', rejected)
  end,

  --- nil preserves implicit-default behaviour (`implicit_no`).
  ---@type Sanitizer
  fee = function(tags, rejected)
    if tags.fee == nil then
      return 'implicit_no'
    end
    return FEE_CHECK(tags.fee, 'fee', rejected)
  end,

  --- `cargo_bike=*`, published as `access_cargo_bike`
  cargo_bike = SANITIZE_TAGS.allowlist({
    key = 'cargo_bike',
    allowed = { 'yes', 'designated' },
    ignored = { 'no' },
  }),

  lit = SANITIZE_TAGS.allowlist({
    key = 'lit',
    allowed = YES_NO,
  }),

  --- `bicycle_parking=*`, the type of stand
  stand_type = SANITIZE_TAGS.allowlist({
    key = 'bicycle_parking',
    -- The values of https://wiki.openstreetmap.org/wiki/Key:bicycle_parking that occur in Germany.
    allowed = {
      -- Stands and holders
      'stands', 'wide_stands', 'bollard', 'wall_loops', 'rack', 'safe_loops', 'ground_slots', 'anchors',
      'lean_and_stick', 'handlebar_holder', 'upright_stands', 'two-tier',
      -- Closed or covered
      'shed', 'building', 'lockers', 'streetpod', 'smart_dock',
      -- No holder
      'floor',
    },
  }),

  --- `bicycle_rental=*`, the type of rental station
  rental_type = SANITIZE_TAGS.allowlist({
    key = 'bicycle_rental',
    allowed = { 'docking_station', 'dropoff_point', 'key_dispensing_machine' },
  }),

  surveillance = SANITIZE_TAGS.allowlist({
    key = 'surveillance',
    allowed = { 'outdoor', 'public', 'indoor', 'yes', 'webcam', 'traffic', 'camera', 'private' },
    ignored = { 'no' },
  }),

  --- Reads `<amenity>:position` (e.g. `small_electric_vehicle_parking:position`), then `bicycle_parking:position`, then `position`.
  ---@type Sanitizer
  position = function(tags, rejected)
    local key = AMENITY_POSITION_KEYS[tags.amenity]
    local value = key and tags[key] or nil
    if value == nil then
      key = 'bicycle_parking:position'
      value = tags[key]
    end
    if value == nil then
      key = 'position'
      value = tags[key]
    end
    return POSITION_CHECK(value, key, rejected)
  end,

  --- Records `rejected[key]` when `key` is set but not a number, else publishes nothing:
  --- the capacity of a row comes from kind_parts.lua.
  ---@param tags OsmTags
  ---@param key string
  ---@param rejected OsmTags|nil
  capacity_check = function(tags, key, rejected)
    local value = tags[key]
    if rejected and value ~= nil and tonumber(value) == nil then
      rejected[key] = value
    end
  end,
}

return SANITIZE_BICYCLE_PARKING
