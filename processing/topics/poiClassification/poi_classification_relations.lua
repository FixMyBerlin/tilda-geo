local metadata = require('topics.helper.metadata')
local default_id = require('topics.helper.default_id')
local LOG_ERROR = require('topics.poiClassification.poiClassification_errors')
local poi_classification_tables = require('topics.poiClassification.poi_classification_tables')
local exit_processing = require('topics.poiClassification.helper.exit_processing')
local result_tags = require('topics.poiClassification.helper.result_tags')
local minzoom = require('topics.poiClassification.helper.minzoom')
local point_in_largest_area = require('topics.helper.point_in_largest_area')

local table = poi_classification_tables.table

local function poi_classification_relations(object)
  if exit_processing(object) then return end
  if object.tags.type ~= 'multipolygon' then return end

  local cleaned_tags, replaced_tags = result_tags(object)
  local geom = point_in_largest_area(object:as_multipolygon())
  LOG_ERROR.SANITIZED_VALUE(object, geom, replaced_tags, 'poiClassification_relation')

  table:insert({
    tags = cleaned_tags,
    meta = metadata(object),
    geom = geom,
    minzoom = minzoom(cleaned_tags),
    id = default_id(object),
  })
end

return poi_classification_relations
