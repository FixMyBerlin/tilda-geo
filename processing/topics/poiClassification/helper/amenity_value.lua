local FORMAL_EDUCATION = require('topics.poiClassification.helper.formal_education')

-- The `amenity` value of a place. A school may have only `education=school`; it counts like `amenity=school`.
-- @see https://wiki.openstreetmap.org/wiki/Key:education
---@param tags OsmTags
---@return string|nil
local function amenity_value(tags)
  if tags.amenity then return tags.amenity end
  if FORMAL_EDUCATION[tags.education] then return tags.education end
  return nil
end

return amenity_value
