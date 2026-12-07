local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string, traffic_sign = SANITIZE_TAGS.traffic_sign, mapillary_ids = SANITIZE_TAGS.mapillary_ids }

---@param tags OsmTags
---@param traffic_sign table
---@param direction number|nil
---@param direction_source string|nil
---@return table, table
local function result_tags_traffic_signs(tags, traffic_sign, direction, direction_source)
  local raw_traffic_sign = tags.traffic_sign or tags['traffic_sign:both']
  if traffic_sign and traffic_sign.traffic_sign then
    raw_traffic_sign = traffic_sign.traffic_sign
  end

  local result_tags = {
    traffic_sign = SANITIZE.traffic_sign(raw_traffic_sign),
    offset = traffic_sign.offset,
    direction = direction,
    direction_source = direction_source,
    description = SANITIZE.safe_string(tags.description or tags.note),
    mapillary = SANITIZE.mapillary_ids({ tags.mapillary }),
    ['osm_traffic_sign:direction'] = SANITIZE.safe_string(tags['traffic_sign:direction']),
    ['osm_traffic_sign:forward'] = SANITIZE.safe_string(tags['traffic_sign:forward']),
    ['osm_traffic_sign:backward'] = SANITIZE.safe_string(tags['traffic_sign:backward']),
    ['osm_traffic_sign:both'] = SANITIZE.safe_string(tags['traffic_sign:both']),
    osm_direction = SANITIZE.safe_string(tags.direction),
  }

  return result_tags, {}
end

return result_tags_traffic_signs
