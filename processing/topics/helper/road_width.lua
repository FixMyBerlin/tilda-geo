local parse_width = require('topics.helper.parse_width')

---Width of a road in meters: `width`, then `est_width`, then an estimate by `highway`, then 8
---@param tags OsmTags
---@return number
local function road_width(tags)
  local width = parse_width(tags['width']) or parse_width(tags['est_width'])
  if width then return width end

  local street_widths = {
    primary = 10,
    secondary = 8,
    tertiary = 6,
    residential = 6,
  }
  if street_widths[tags['highway']] then
    return street_widths[tags['highway']]
  end

  return 8
end

return road_width
