local SANITIZE = require('topics.barriers.helper.sanitize_barrier_tags')

---@param tags OsmTags
---@return OsmTags result_tags
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_barriers(tags)
  local rejected = {}
  local result_tags = {
    tunnel = SANITIZE.tunnel(tags, rejected),
    waterway = SANITIZE.waterway(tags, rejected),
    aerodrome = SANITIZE.aerodrome(tags, rejected),
    name = SANITIZE.safe_string(tags.name),
    natural = SANITIZE.natural(tags, rejected),
    railway = SANITIZE.railway(tags, rejected),
    usage = SANITIZE.usage(tags, rejected),
    area = tags._computed_area,
    highway = SANITIZE.highway(tags, rejected),
    bridge = SANITIZE.bridge(tags, rejected),
  }
  return result_tags, rejected
end

return result_tags_barriers
