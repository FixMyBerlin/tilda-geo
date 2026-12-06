local parse_width = require('topics.helper.parse_width')

local STREET_WIDTHS = {
  primary = 10,
  secondary = 8,
  tertiary = 6,
  residential = 6,
}

---Width of a road in meters: `width`, then `est_width`, then an estimate by `highway`, then 8
---@param tags OsmTags
---@return number
local function road_width(tags)
  local width = parse_width(tags['width']) or parse_width(tags['est_width'])
  if width then return width end

  if STREET_WIDTHS[tags['highway']] then
    return STREET_WIDTHS[tags['highway']]
  end

  return 8
end

return road_width
