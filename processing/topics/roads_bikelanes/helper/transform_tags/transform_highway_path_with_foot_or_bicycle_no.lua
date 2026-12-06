-- Transform misclassified highway=path tags to their correct primary highway type.
--
-- Background: We allow highway=path with foot=no for bikelane categorization, but for roads processing
-- we need to be more strict about path accessibility. Instead of excluding these paths entirely,
-- we transform them to their (assumed) actual infrastructure type based on access restrictions:
-- - highway=path + foot=no + bicycle=designated/yes/nil → highway=cycleway
-- - highway=path + foot=yes/designated/nil + bicycle=no → highway=footway
--
---@param dest_tags OsmTags The input table of OSM tags to mutate in-place
local function transform_highway_path_with_foot_or_bicycle_no(dest_tags)
  if dest_tags.highway ~= 'path' then
    return
  end

  -- Transform highway=path + foot=no + bicycle=designated/yes/nil -> highway=cycleway
  if dest_tags.foot == 'no' and (dest_tags.bicycle == 'designated' or dest_tags.bicycle == 'yes' or dest_tags.bicycle == nil) then
    dest_tags.highway = 'cycleway'
    dest_tags.foot = nil
    dest_tags.bicycle = nil
    return
  end

  -- Transform highway=path + foot=yes/designated/nil + bicycle=no -> highway=footway
  if dest_tags.bicycle == 'no' and (dest_tags.foot == 'yes' or dest_tags.foot == 'designated' or dest_tags.foot == nil) then
    dest_tags.highway = 'footway'
    dest_tags.foot = nil
    dest_tags.bicycle = nil
    return
  end
end

return transform_highway_path_with_foot_or_bicycle_no
