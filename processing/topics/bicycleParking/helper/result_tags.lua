local SANITIZE = require('topics.bicycleParking.sanitize_bicycle_parking_tags')

--- Tags shared by all parts of an object. `kind` and `capacity` are set per part (see kind_parts.lua).
---@param tags OsmTags
---@return OsmTags result_tags
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_bicycle_parking(tags)
  local rejected = {}
  local result_tags = {
    access = SANITIZE.access(tags, rejected),
    covered = SANITIZE.covered(tags, rejected),
    fee = SANITIZE.fee(tags, rejected),
    access_cargo_bike = SANITIZE.cargo_bike(tags, rejected),
    lit = SANITIZE.lit(tags, rejected),
    stand_type = SANITIZE.stand_type(tags, rejected),
    rental_type = SANITIZE.rental_type(tags, rejected),
    name = SANITIZE.safe_string(tags.name),
    operator = SANITIZE.safe_string(tags.operator),
    operator_type = SANITIZE.operator_type(tags, rejected),
    network = SANITIZE.safe_string(tags.network),
    mapillary = SANITIZE.mapillary_ids({ tags.mapillary }, 'mapillary', rejected),
    description = SANITIZE.safe_string(tags.description),
    traffic_sign = SANITIZE.traffic_sign(tags.traffic_sign),
    count = tonumber(tags['bicycle_parking:count']),
    position = SANITIZE.position(tags, rejected),
    indoor = SANITIZE.indoor(tags, rejected),
    maxstay = SANITIZE.safe_string(tags.maxstay),
    surface = SANITIZE.surface(tags, rejected),
    surveillance = SANITIZE.surveillance(tags, rejected),
  }

  -- `capacity` is set per part (see kind_parts.lua) and never published here. A value that is not a number is reported as an error.
  SANITIZE.capacity_check(tags, 'capacity', rejected)
  SANITIZE.capacity_check(tags, 'capacity:cargo_bike', rejected)

  return result_tags, rejected
end

return result_tags_bicycle_parking
