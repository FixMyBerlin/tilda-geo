local DIRECTION_SIDE = require('topics.helper.direction_side')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

local PARKING_VALUES = { 'no', 'yes', 'lane', 'street_side', 'on_kerb', 'half_on_kerb', 'shoulder', 'separate' }
local PARKING_CHECK = SANITIZE_TAGS.check({
  allowed = PARKING_VALUES,
})

local PARKING_EXTENDED_VALUES = { 'surface' }
for _, value in ipairs(PARKING_VALUES) do table.insert(PARKING_EXTENDED_VALUES, value) end
local PARKING_EXTENDED_CHECK = SANITIZE_TAGS.check({
  allowed = PARKING_EXTENDED_VALUES,
})

local PARKING_OFF_STREET_CHECK = SANITIZE_TAGS.check({
  allowed = { 'surface', 'depot', 'rooftop', 'layby', 'multi-storey', 'underground', 'garage_boxes', 'carport', 'sheds' },
  aliases = { carports = 'carport' },
})

-- CRITICAL: Keep building values in sync with off_street_parking_area_categories.lua and filter-expressions-nightly.txt
local BUILDING_TO_PARKING = { parking = 'multi-storey', garage = 'garage', garages = 'garage', carport = 'carport' }

-- Parking sanitizers read the unnested tags of one side (`orientation`, not `parking:left:orientation`).
---@class SanitizeParkingTags
local SANITIZE_PARKING_TAGS = {
  -- shared
  access = SANITIZE_TAGS.access,
  bridge = SANITIZE_TAGS.bridge,
  covered = SANITIZE_TAGS.covered,
  informal = SANITIZE_TAGS.informal,
  oneway_road = SANITIZE_TAGS.oneway_road,
  road_name = SANITIZE_TAGS.road_name,
  safe_string = SANITIZE_TAGS.safe_string,
  mapillary_ids = SANITIZE_TAGS.mapillary_ids,
  traffic_sign = SANITIZE_TAGS.traffic_sign,
  tunnel = SANITIZE_TAGS.tunnel,

  -- parking
  --- A `parking:<side>` value, for decisions (no record of rejected values).
  ---@param value string|nil
  ---@return string|nil
  parking_value = function(value)
    return PARKING_CHECK(value, 'parking')
  end,

  -- `parking` is our main tag.
  -- for is_driveway this is alway some precise value (because everything else is excluded)
  -- for is_road this with either 'missing' or some precise value.
  -- except for dual_carriageway|s when we fall back to 'not_expected' instead of 'missing'.
  -- A rejected value stays empty.
  ---@param tags OsmTags
  ---@param rejected OsmTags|nil
  ---@param dual_carriageway string|nil
  ---@return string|nil
  parking_extended = function(tags, rejected, dual_carriageway)
    local result = PARKING_EXTENDED_CHECK(tags.parking, 'parking', rejected)
    if result == nil and tags.parking ~= nil then return nil end
    if result == nil and dual_carriageway == 'yes' then return 'not_expected' end
    return result or 'missing'
  end,

  -- When location is given (not nil), we apply special category processing and SQL logic
  -- (e.g., splitting areas into front/back kerbs in `tilda_parking_area_to_line`)
  location = SANITIZE_TAGS.allowlist({
    key = 'location',
    allowed = { 'median', 'lane_centre' },
    aliases = { lane_center = 'lane_centre' },
    ignored = { 'underground' },
  }),
  orientation = SANITIZE_TAGS.allowlist({
    key = 'orientation',
    allowed = { 'perpendicular', 'parallel', 'diagonal' },
  }),
  markings = SANITIZE_TAGS.allowlist({
    key = 'markings',
    allowed = { 'yes', 'no' },
    aliases = { bleached = 'yes' },
  }),
  -- TODO: How to handle… { 'no', 'customers', 'delivery', 'permissive', 'permit', 'residents', 'unknown' })
  disabled = SANITIZE_TAGS.allowlist({
    key = 'disabled',
    allowed = { 'private', 'designated', 'yes' },
  }),
  -- TODO: How to handle… { 'none' })
  restriction = SANITIZE_TAGS.allowlist({
    key = 'restriction',
    allowed = { 'no_parking', 'no_stopping', 'no_standing', 'loading_only', 'charging_only' },
  }),
  direction = SANITIZE_TAGS.allowlist({
    key = 'direction',
    allowed = { 'back_in', 'head_in' },
  }),
  reason = SANITIZE_TAGS.allowlist({
    key = 'reason',
    allowed = { 'narrow', 'cycleway', 'turn_lane', 'bus_lane', 'bus_stop', 'turnaround', 'priority_road', 'living_street', 'dual_carriage', 'markings', 'rails', 'structure', 'junction', 'driveway', 'crossing', 'fire_lane', 'loading_zone', 'passenger_loading_zone', 'street_cleaning' },
  }),
  staggered = SANITIZE_TAGS.allowlist({
    key = 'staggered',
    allowed = { 'yes', 'no' },
  }),
  fee = SANITIZE_TAGS.allowlist({
    key = 'fee',
    allowed = { 'yes', 'no' },
  }),
  service = SANITIZE_TAGS.allowlist({
    key = 'service',
    allowed = { 'driveway', 'parking_aisle', 'yard', 'alley', 'spur', 'siding', 'emergency_access', 'crossover', 'drive-through' },
  }),
  --- Publishes nothing; records unexpected `amenity` values of off-street parking.
  amenity_off_street_parking = SANITIZE_TAGS.allowlist({
    key = 'amenity',
    allowed = {},
    ignored = { 'parking', 'parking_entrance' },
  }),

  --- `parking=*` of an off-street parking, else derived from `building=*`.
  ---@type Sanitizer
  parking_off_street = function(tags, rejected)
    if tags.parking then
      return PARKING_OFF_STREET_CHECK(tags.parking, 'parking', rejected)
    end
    if tags.building then
      local parking_value = BUILDING_TO_PARKING[tags.building]
      if parking_value == nil and rejected then
        rejected.building = tags.building
      end
      return parking_value
    end
    return nil
  end,

  ---@param value string|nil
  direction_to_side = function(value)
    return DIRECTION_SIDE.direction_to_side(value)
  end,
}

return SANITIZE_PARKING_TAGS
