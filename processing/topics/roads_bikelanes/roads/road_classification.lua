local derive_traffic_signs = require('topics.helper.derive_traffic_signs')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local parse_width = require('topics.helper.parse_width')
local merge_table = require('topics.helper.merge_table')
local road_classification_road_value = require('topics.roads_bikelanes.roads.road_classification_road_value')

---@param object_tags OsmTags
---@param rejected OsmTags unknown `oneway`, `oneway:bicycle`, `bridge` and `tunnel` values are recorded here
---@return table
local function road_classification(object_tags, rejected)
  local result_tags = {
    road = road_classification_road_value(object_tags),
    oneway = SANITIZE_TAGS.oneway_road(object_tags, rejected),
    oneway_bicycle = SANITIZE_TAGS.oneway_bicycle(object_tags, rejected),
    width = parse_width(object_tags.width),
    width_source = SANITIZE_TAGS.safe_string(object_tags['source:width']),
    width_effective = parse_width(object_tags['width:effective']),
    bridge = SANITIZE_TAGS.bridge(object_tags, rejected),
    tunnel = SANITIZE_TAGS.tunnel(object_tags, rejected),
  }

  merge_table(result_tags, derive_traffic_signs(object_tags))

  return result_tags
end

return road_classification
