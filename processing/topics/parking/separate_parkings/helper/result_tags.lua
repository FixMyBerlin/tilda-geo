local merge_table = require('topics.helper.merge_table')
local default_id = require('topics.helper.default_id')
local metadata = require('topics.helper.metadata')
local log = require('topics.helper.log')
local capacity_tags = require('topics.parking.helper.capacity_tags')
local classify_parking_conditions = require('topics.parking.helper.classify_parking_conditions')
local SANITIZE = require('topics.parking.helper.sanitize_parking_tags')
local SURFACE_TAGS = require('topics.parking.helper.surface_tags')
local operator_type = require('topics.parking.helper.operator_type_for_road_parking')

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
---@return OsmTags rewritten_tags
local function result_tags_separate_parking(category, object, area)
  local rejected = {}
  local id = default_id(object)

  local capacity_tags_result = capacity_tags(object.tags)
  local surface_tags_result = SURFACE_TAGS.surface_tags(object.tags, rejected)
  local conditional_categories_result = classify_parking_conditions(object.tags, 'assumed_free')
  local operator_type_result = operator_type.operator_type_for_area(object.tags, object.type, object.id, 'public', rejected)

  -- CRITICAL: Keep these lists in sync:
  -- 1. `result_tags` in `processing/topics/parking/parkings/helper/result_tags_parkings.lua`
  -- 2. `result_tags` in `processing/topics/parking/separate_parkings/helper/result_tags_separate_parking.lua`
  -- 3. `result_tags` in `processing/topics/parking/off_street_parking/helper/result_tags_off_street_parking.lua`
  -- 4. `jsonb_build_object` in `processing/topics/parking/4_merge_parkings.sql`
  local result_tags = {
    side = nil,
    source = object.type == 'node' and 'separate_parking_points' or 'separate_parking_areas',

    -- Road properties
    road = nil,
    road_name = SANITIZE.road_name(object.tags),
    road_width = nil,
    road_width_confidence = nil,
    road_width_source = nil,
    road_oneway = nil,
    operator_type = operator_type_result.value,
    operator_type_source = operator_type_result.source,
    operator_type_confidence = operator_type_result.confidence,
    mapillary = SANITIZE.mapillary_ids({ object.tags.mapillary }, 'mapillary', rejected),

    -- Area
    capacity = capacity_tags_result.value,
    capacity_source = capacity_tags_result.source,
    capacity_confidence = capacity_tags_result.confidence,
    area = area,
    area_confidence = 'high',
    area_source = 'geometry',

    -- Parking properties
    condition_category = conditional_categories_result.condition_category,
    condition_category_primary = conditional_categories_result.condition_category_primary,
    covered = SANITIZE.covered(object.tags, rejected),
    direction = SANITIZE.direction(object.tags, rejected),
    informal = SANITIZE.informal(object.tags, rejected),
    location = SANITIZE.location(object.tags, rejected),
    markings = SANITIZE.markings(object.tags, rejected),
    orientation = SANITIZE.orientation(object.tags, rejected),
    parking = SANITIZE.parking_extended(object.tags, rejected),
    reason = SANITIZE.reason(object.tags, rejected),
    staggered = nil,
    traffic_sign = SANITIZE.traffic_sign(object.tags.traffic_sign),
    zone = SANITIZE.safe_string(object.tags.zone),

    -- Access
    access = SANITIZE.access(object.tags, rejected),

    -- Surface
    surface = surface_tags_result.value,
    surface_confidence = surface_tags_result.confidence,
    surface_source = surface_tags_result.source,
  }

  for key, value in pairs(conditional_categories_result.dropped_tags or {}) do
    rejected[key] = value
  end

  return {
    id = id,
    tags = result_tags,
    meta = metadata(object),
  }, rejected, conditional_categories_result.rewritten_tags or {}
end

return result_tags_separate_parking
