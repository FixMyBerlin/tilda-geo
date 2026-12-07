local DESC = require('topics.helper.tilda_description')
local road_classification = require('topics.roads_bikelanes.roads.road_classification')
local lit = require('topics.roads_bikelanes.lit.lit')
local surface_quality = require('topics.roads_bikelanes.surfaceQuality.surface_quality')
local merge_table = require('topics.helper.merge_table')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

--- The second result holds the unknown OSM values the sanitizers rejected, for `SANITIZED_VALUE` logging.
---@param object_tags OsmTags
---@return SharedResultTags, OsmTags
local function result_tags_roads_bikelanes(object_tags)
  local rejected = {}
  local road_result_tags = {
    name = SANITIZE_TAGS.road_name(object_tags),
    length = object_tags._length,
    area = object_tags._area,
    lifecycle = SANITIZE_TAGS.lifecycle(object_tags, rejected),
    mapillary_coverage = object_tags.mapillary_coverage,
    mapillary = SANITIZE_TAGS.mapillary_ids({ object_tags.mapillary }, 'mapillary', rejected),
    mapillary_forward = SANITIZE_TAGS.mapillary_ids({ object_tags['mapillary:forward'] }, 'mapillary:forward', rejected),
    mapillary_backward = SANITIZE_TAGS.mapillary_ids({ object_tags['mapillary:backward'] }, 'mapillary:backward', rejected),
    mapillary_traffic_sign = SANITIZE_TAGS.mapillary_ids({ object_tags['source:traffic_sign:mapillary'] }, 'source:traffic_sign:mapillary', rejected),
    description = DESC.build(object_tags),
    operator_type = SANITIZE_TAGS.operator_type(object_tags, rejected),
    informal = SANITIZE_TAGS.informal(object_tags, rejected),
    covered = SANITIZE_TAGS.covered_or_indoor(object_tags),
  }
  merge_table(road_result_tags, road_classification(object_tags, rejected))
  merge_table(road_result_tags, lit(object_tags))
  merge_table(road_result_tags, surface_quality(object_tags, rejected))

  return road_result_tags, rejected
end

return result_tags_roads_bikelanes
