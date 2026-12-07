local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local allowed = require('topics.landcover.landuse.helper.allowed_values')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string, access = SANITIZE_TAGS.access }

---@param tags OsmTags
---@return OsmTags result_tags
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_landuse(tags)
  local rejected = {}
  local result_tags = {
    landuse = allowed.matched_value(tags),
    access = SANITIZE.access(tags, rejected),
    name = SANITIZE.safe_string(tags.name),
    operator = SANITIZE.safe_string(tags.operator),
  }
  return result_tags, rejected
end

return result_tags_landuse
