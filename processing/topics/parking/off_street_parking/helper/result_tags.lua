local default_id = require('topics.helper.default_id')
local metadata = require('topics.helper.metadata')
local log = require('topics.helper.log')
local classify_parking_conditions = require('topics.parking.helper.classify_parking_conditions')
local SANITIZE = require('topics.parking.helper.sanitize_parking_tags')
local round = require('topics.helper.round')
local SURFACE_TAGS = require('topics.parking.helper.surface_tags')
local operator_type = require('topics.parking.helper.operator_type_for_road_parking')
local area_minzoom = require('topics.parking.off_street_parking.helper.area_minzoom')

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
---@return OsmTags rewritten_tags
local function result_tags_off_street_parking(result, area)
  local rejected = {}
  local id = default_id(result.object)

  local surface_tags_result = SURFACE_TAGS.surface_tags(result.object.tags, rejected)
  local conditional_categories_result = classify_parking_conditions(result.object.tags, 'assumed_private')
  -- Get capacity from category (handles both tag-based and area-based capacity)
  local capacity_tags_result = result.category:get_capacity(result.object.tags, area)
  local operator_type_result = operator_type.operator_type_for_area(result.object.tags, result.object.type, result.object.id, 'private', rejected)

  -- CRITICAL: Keep these lists in sync:
  -- 1. `result_tags` in `processing/topics/parking/parkings/helper/result_tags_parkings.lua`
  -- 2. `result_tags` in `processing/topics/parking/separate_parkings/helper/result_tags_separate_parking.lua`
  -- 3. `result_tags` in `processing/topics/parking/off_street_parking/helper/result_tags_off_street_parking.lua`
  -- 4. `jsonb_build_object` in `processing/topics/parking/4_merge_parkings.sql` (if applicable for off-street)
  local result_tags = {
    side = nil,
    source = nil, -- Not used (no centroid/centerofmass processing)

    -- Road properties (not applicable for off-street parking, kept for structure comparison)
    road = nil,
    road_name = nil,
    road_width = nil,
    road_width_confidence = nil,
    road_width_source = nil,
    road_oneway = nil,
    operator_type = operator_type_result.value,
    operator_type_source = operator_type_result.source,
    operator_type_confidence = operator_type_result.confidence,
    mapillary = SANITIZE.mapillary_ids({ result.object.tags.mapillary }, 'mapillary', rejected),

    -- Capacity & Area
    capacity = capacity_tags_result.value,
    capacity_source = capacity_tags_result.source,
    capacity_confidence = capacity_tags_result.confidence,
    area = round(area, 2),
    area_confidence = area ~= nil and 'high' or nil,
    area_source = area ~= nil and 'geometry' or nil,

    -- Parking properties
    condition_category = conditional_categories_result.condition_category,
    condition_category_primary = conditional_categories_result.condition_category_primary,
    covered = SANITIZE.covered(result.object.tags, rejected),
    direction = SANITIZE.direction(result.object.tags, rejected),
    informal = SANITIZE.informal(result.object.tags, rejected),
    location = SANITIZE.location(result.object.tags, rejected),
    markings = SANITIZE.markings(result.object.tags, rejected),
    orientation = SANITIZE.orientation(result.object.tags, rejected),
    parking = SANITIZE.parking_off_street(result.object.tags, rejected),
    reason = SANITIZE.reason(result.object.tags, rejected),
    staggered = nil,
    traffic_sign = SANITIZE.traffic_sign(result.object.tags.traffic_sign),
    zone = SANITIZE.safe_string(result.object.tags.zone),

    -- Access
    access = SANITIZE.access(result.object.tags, rejected),

    -- Surface
    surface = surface_tags_result.value,
    surface_confidence = surface_tags_result.confidence,
    surface_source = surface_tags_result.source,

    -- Off street parking attributes:
    category = result.category.id,
  }
  -- Publishes nothing; records unexpected `amenity` values.
  SANITIZE.amenity_off_street_parking(result.object.tags, rejected)

  local result_meta = metadata(result.object)

  for key, value in pairs(conditional_categories_result.dropped_tags or {}) do
    rejected[key] = value
  end

  return {
    id = id,
    tags = result_tags,
    meta = result_meta,
    minzoom = area_minzoom(area),
  }, rejected, conditional_categories_result.rewritten_tags or {}
end

return result_tags_off_street_parking
