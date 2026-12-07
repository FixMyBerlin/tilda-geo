local merge_table = require('topics.helper.merge_table')
local default_id = require('topics.helper.default_id')
local metadata = require('topics.helper.metadata')
local log = require('topics.helper.log')
local SANITIZE = require('topics.helper.sanitize_tags')

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_crossings(result)
  local rejected = {}
  local id = default_id(result.object) .. '/' .. result.object.tags.side

  local result_tags = {
    category = result.category.id,
    source = result.category.source,
    side = result.object.tags.side,
    buffer_radius = result.category:get_buffer_radius(result.object.tags),
  }

  result_tags.osm_mapillary = SANITIZE.mapillary_ids({ result.object.tags.mapillary }, 'mapillary', rejected)
  for _, tag_key in ipairs(result.category.tags_cc) do
    result_tags['osm_' .. tag_key] = SANITIZE.safe_string(result.object.tags[tag_key])
  end
  merge_table(result_tags, result.category:get_tags(result.object.tags))

  local result_meta = metadata(result.object)

  return {
    id = id,
    tags = result_tags,
    meta = result_meta,
  }, rejected
end

return result_tags_crossings
