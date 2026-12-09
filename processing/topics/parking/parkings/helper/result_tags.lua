local default_id = require('topics.helper.default_id')
local metadata = require('topics.helper.metadata')
local road_classification_road_value = require('topics.roads_bikelanes.roads.road_classification_road_value')
local log = require('topics.helper.log')
local road_width_tags = require('topics.parking.roads.helper.road_width_tags')
local capacity_tags = require('topics.parking.helper.capacity_tags')
local THIS_OR_THAT = require('topics.parking.parkings.helper.this_or_that')
local SANITIZE = require('topics.parking.helper.sanitize_parking_tags')
local classify_parking_conditions = require('topics.parking.helper.classify_parking_conditions')
local operator_type = require('topics.parking.helper.operator_type_for_road_parking')
local nested_parking_key = require('topics.parking.parkings.helper.nested_parking_key')
local SURFACE_TAGS = require('topics.parking.helper.surface_tags')

-- EXAMPLE
-- INPUT
-- ['parking:left'] = 'no',
-- ['parking:left:restriction'] = 'no_stopping',
-- ['parking:right'] = 'lane',
-- ['parking:right:fee'] = 'no',
-- ['parking:right:markings'] = 'yes',
-- ['parking:right:orientation'] = 'parallel',
-- ['parking:right:restriction:conditional'] = 'loading_only @ (Mo-Fr 08:00-18:00)',
--
-- LEFT
-- parent_highway = 'residential',
-- parking = 'no',
-- restriction = 'no_stopping',
-- side = 'left'
--
-- RIGHT
-- fee = 'no',
-- markings = 'yes',
-- orientation = 'parallel',
-- parent_highway = 'residential',
-- parking = 'lane',
-- ['restriction:conditional'] = 'loading_only @ (Mo-Fr 08:00-18:00)',
-- side = 'right'

---@return table row_data
---@return OsmTags rejected raw values for `SANITIZED_VALUE`, with the original `parking:*` keys
---@return OsmTags rewritten_tags
local function result_tags_parkings(object)
  local rejected = {}
  local id = default_id(object) .. '/' .. object.tags.side

  local road_width_tags_result = road_width_tags(object.tags)
  local capacity_tags_result = capacity_tags(object.tags)
  local surface_tags_result = SURFACE_TAGS.surface_tags_with_parent(object.tags, object._parent_tags)
  local conditional_categories_result = classify_parking_conditions(object.tags, 'assumed_free')
  local operator_type_result = operator_type.operator_type_for_road_parking(object.tags, object._parent_tags, 'public')

  -- CRITICAL: Keep these lists in sync:
  -- 1. `result_tags` in `processing/topics/parking/parkings/helper/result_tags_parkings.lua`
  -- 2. `result_tags` in `processing/topics/parking/separate_parkings/helper/result_tags_separate_parking.lua`
  -- 3. `result_tags` in `processing/topics/parking/off_street_parking/helper/result_tags_off_street_parking.lua`
  -- 4. `jsonb_build_object` in `processing/topics/parking/4_merge_parkings.sql`
  local result_tags = {
    -- `side` is left or right of the OSM way as it is drawn, also on `oneway=-1` roads (where the way
    -- is drawn against the direction of travel, so `side` is reversed compared to the traffic).
    -- This differs from `roads` and `bikelanes`: there, lines of `oneway=-1` ways are reversed to
    -- point in the direction of travel, and `left`/`right` follow that reversed line
    -- (`roads_bikelanes/helper/line_direction.lua`). So on a `oneway=-1` road, `side=left` here is
    -- `bikelane_right` in `roads`.
    side = object.tags.side, -- see transform_parkings()
    source = 'parent_highway',

    -- Road properties
    road = road_classification_road_value(object._parent_tags),
    road_name = THIS_OR_THAT.value(SANITIZE.road_name(object.tags), SANITIZE.road_name(object._parent_tags)),
    road_width = road_width_tags_result.value,
    road_width_confidence = road_width_tags_result.confidence,
    road_width_source = road_width_tags_result.source,
    road_oneway = SANITIZE.oneway_road(object._parent_tags, rejected),
    operator_type = operator_type_result.value,
    operator_type_source = operator_type_result.source,
    operator_type_confidence = operator_type_result.confidence,
    mapillary = SANITIZE.mapillary_ids({ object.tags.mapillary }, 'mapillary', rejected) or SANITIZE.mapillary_ids({ object._parent_tags.mapillary }, 'mapillary', rejected),

    -- Capacity & Area
    capacity = capacity_tags_result.value,
    capacity_source = capacity_tags_result.source,
    capacity_confidence = capacity_tags_result.confidence,
    area = nil,
    area_confidence = nil,
    area_source = nil,

    -- Parking properties
    condition_category = conditional_categories_result.condition_category,
    condition_category_primary = conditional_categories_result.condition_category_primary,
    covered = SANITIZE.covered(object.tags, rejected),
    direction = SANITIZE.direction(object.tags, rejected),
    informal = SANITIZE.informal(object.tags, rejected),
    location = SANITIZE.location(object.tags, rejected),
    markings = SANITIZE.markings(object.tags, rejected),
    orientation = SANITIZE.orientation(object.tags, rejected),
    parking = SANITIZE.parking_extended(object.tags, rejected, object._parent_tags.dual_carriageway),
    reason = SANITIZE.reason(object.tags, rejected),
    staggered = SANITIZE.staggered(object.tags, rejected),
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
  -- Log with the original OSM keys (`parking:left:orientation`), not the unnested ones
  local nested_rejected = {}
  for key, value in pairs(rejected) do
    nested_rejected[nested_parking_key(object._parent_tags, object.tags.side, key, value)] = value
  end
  local rewritten_tags = {}
  for key, value in pairs(conditional_categories_result.rewritten_tags or {}) do
    rewritten_tags[nested_parking_key(object._parent_tags, object.tags.side, key, value)] = value
  end

  return {
    id = id,
    side = object.tags.side,
    tags = result_tags,
    meta = metadata(object),
  }, nested_rejected, rewritten_tags
end

return result_tags_parkings
