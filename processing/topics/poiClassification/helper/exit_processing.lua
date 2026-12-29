local S = require('topics.poiClassification.helper.sanitize_poi_classification_tags')
local amenity_value = require('topics.poiClassification.helper.amenity_value')
local FORMAL_EDUCATION = require('topics.poiClassification.helper.formal_education')

local function exit_processing(object)
  local amenity = amenity_value(object.tags)
  if not (amenity or object.tags.shop or object.tags.tourism or object.tags.leisure) then
    return true
  end

  -- Schools and other education are places people travel to, also when only pupils and staff may enter.
  if object.tags.access == 'private' and not FORMAL_EDUCATION[amenity] then
    return true
  end

  if object.tags.shop
    or S.is_allowed_import_value(amenity)
    or S.is_allowed_import_value(object.tags.tourism)
    or S.is_allowed_import_value(object.tags.leisure)
  then
    if object.tags.tourism == 'information' then
      if object.tags.information == 'office' or object.tags.information == 'visitor_centre' then
        return false
      end
      return true
    end

    return false
  end

  return true
end

return exit_processing
