local log = require('topics.helper.log')
local default_id = require('topics.helper.default_id')

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_public_transport_stops(result)
  local rejected = {}
  local category = result.category
  local object = result.object
  local tags = result.object.tags

  local result_tags = {
    category = category.id,
    buffer_radius = category.buffer_radius,
  }

  -- Add category-specific tags
  local category_tags = category:get_tags(tags, rejected)
  for key, value in pairs(category_tags) do
    result_tags[key] = value
  end

  local row_data = {
    id = default_id(object),
    tags = result_tags,
    meta = {},
  }

  return row_data, rejected
end

return result_tags_public_transport_stops
