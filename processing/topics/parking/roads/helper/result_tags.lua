local default_id = require('topics.helper.default_id')
local metadata = require('topics.helper.metadata')
local road_classification_road_value = require('topics.roads_bikelanes.roads.road_classification_road_value')
local is_driveway_check = require('topics.parking.roads.helper.is_driveway')
local has_parking_check = require('topics.parking.parkings.helper.has_parking')
local SANITIZE = require('topics.parking.helper.sanitize_parking_tags')
local road_width_tags = require('topics.parking.roads.helper.road_width_tags')

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_roads(object)
  local rejected = {}
  local id = default_id(object)
  local road_width_tags_result = road_width_tags(object.tags)
  local is_driveway = is_driveway_check(object.tags)

  local result_tags = {
    highway = object.tags.highway,
    road = road_classification_road_value(object.tags),
    name = SANITIZE.road_name(object.tags),
    category = is_driveway and 'driveway' or 'road',
    is_driveway = is_driveway,
    has_parking = has_parking_check(object.tags),
    has_embedded_rails = object.tags.embedded_rails == 'tram',
    bridge = SANITIZE.bridge(object.tags, rejected),
    tunnel = SANITIZE.tunnel(object.tags, rejected),
    width = road_width_tags_result.value,
    width_confidence = road_width_tags_result.confidence,
    width_source = road_width_tags_result.source,
    -- NOTE: In the future we might want to also check `placement`
    -- (More about `placement` in https://strassenraumkarte.osm-berlin.org/posts/2021-12-31-micromap-update)
    offset_left = road_width_tags_result.value / 2,
    offset_right = road_width_tags_result.value / 2,
  }

  result_tags.osm_mapillary = SANITIZE.mapillary_ids({ object.tags.mapillary }, 'mapillary', rejected)
  result_tags.osm_service = SANITIZE.service(object.tags, rejected)

  local result_meta = metadata(object)

  return {
    id = id,
    tags = result_tags,
    meta = result_meta,
  }, rejected
end

return result_tags_roads
