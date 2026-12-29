local infer_address = require('topics.helper.infer_address')
local merge_table = require('topics.helper.merge_table')
local SANITIZE = require('topics.poiClassification.helper.sanitize_poi_classification_tags')
local amenity_value = require('topics.poiClassification.helper.amenity_value')
local FORMAL_EDUCATION = require('topics.poiClassification.helper.formal_education')

---@param object {tags: table}
---@return table, table
local function result_tags_poi_classification(object)
  local tags = object.tags
  local amenity = amenity_value(tags)
  local result_tags = {
    name = SANITIZE.safe_string(tags.name),
  }
  local address_tags = infer_address(tags)
  merge_table(result_tags, address_tags)

  if tags.shop then
    result_tags.category = SANITIZE.resolve_category(tags.shop) or 'Einkauf'
    result_tags.type = 'shop-' .. SANITIZE.type_suffix('shop', tags.shop)
  end
  if amenity then
    result_tags.category = SANITIZE.resolve_category(amenity)
    result_tags.type = 'amenity-' .. SANITIZE.type_suffix('amenity', amenity)
  end
  if tags.tourism then
    result_tags.category = SANITIZE.resolve_category(tags.tourism)
    result_tags.type = 'tourism-' .. SANITIZE.type_suffix('tourism', tags.tourism)
  end
  if tags.leisure then
    result_tags.category = SANITIZE.resolve_category(tags.leisure)
    result_tags.type = 'leisure-' .. SANITIZE.type_suffix('leisure', tags.leisure)
  end

  if FORMAL_EDUCATION[amenity] then
    result_tags.formalEducation = amenity
  end

  return result_tags, {}
end

return result_tags_poi_classification
