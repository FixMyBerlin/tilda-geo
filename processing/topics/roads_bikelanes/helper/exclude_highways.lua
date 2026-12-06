local highway_classes = require('topics.helper.highway_classes')

local exclude_highways = {
  -- Roads skip these; highwayAreas is the inverse and keeps them.
  -- See https://github.com/FixMyBerlin/private-issues/issues/1038
  by_area = function(tags)
    return tags.area == 'yes'
  end,

  by_other_tags = function(tags)
    -- Skip piers
    if tags.man_made == 'pier' then
      return true
    end

    -- https://wiki.openstreetmap.org/wiki/Tag:leisure%3Dtrack needed to filter some MTB `path`
    if tags.leisure == 'track' then
      return true
    end

    return false
  end,

  by_highway_class = function(tags)
    if not tags.highway then return true end

    -- Skip stuff like 'construction' (some), 'proposed', 'platform' (Haltestellen), 'rest_area' (https://wiki.openstreetmap.org/wiki/DE:Tag:highway=rest%20area)
    if highway_classes.road_and_path_classes[tags.highway] then
      return false
    end

    return true
  end,
}

return exclude_highways
