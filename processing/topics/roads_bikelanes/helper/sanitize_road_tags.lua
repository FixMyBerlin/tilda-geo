local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local parse_length = require('topics.helper.parse_length')

-- Sided sanitizers are tables per side: `SANITIZE_ROAD_TAGS.separation.left(tags, rejected)`.
-- The left side also reads the key without side (`separation`), like the OSM default.

---@alias SidedSanitizer { left: Sanitizer, right: Sanitizer }

---@param key string
---@param options CheckOptions
---@return SidedSanitizer
local function sided_allowlist(key, options)
  local function for_side(keys)
    return SANITIZE_TAGS.allowlist({
      keys = keys,
      allowed = options.allowed,
      aliases = options.aliases,
      ignored = options.ignored,
    })
  end
  return {
    left = for_side({ key .. ':left', key .. ':both', key }),
    right = for_side({ key .. ':right', key .. ':both' }),
  }
end

---@param side SideKey
---@return fun(tags: OsmTags): number|nil
local function buffer_for_side(side)
  local side_key = 'buffer:' .. side
  return function(tags)
    local value = tags[side_key] or tags['buffer:both']
    if side == 'left' then
      value = value or tags.buffer
    end
    if value == 'no' or value == 'none' then
      return 0
    end
    return parse_length(value)
  end
end

---@class SanitizeRoadTags
local SANITIZE_ROAD_TAGS = {
  -- shared
  safe_string = SANITIZE_TAGS.safe_string,
  mapillary_ids = SANITIZE_TAGS.mapillary_ids,
  lifecycle = SANITIZE_TAGS.lifecycle,
  bridge = SANITIZE_TAGS.bridge,
  tunnel = SANITIZE_TAGS.tunnel,

  -- roads
  surface_color = SANITIZE_TAGS.allowlist({
    keys = { 'surface:colour', 'surface:color' },
    allowed = { 'red', 'green', 'red;green', 'no' },
    aliases = { none = 'no', grey = 'no', gray = 'no', ['#888888'] = 'no', silver = 'no', dimgray = 'no', ['#b5565a'] = 'red', orange = 'red', ['green;red'] = 'red;green' },
  }),

  separation = sided_allowlist('separation', {
    allowed = { 'no', 'bollard', 'flex_post', 'vertical_panel', 'studs', 'bump', 'planter', 'kerb', 'fence', 'jersey_barrier', 'guard_rail', 'structure', 'ditch', 'greenery', 'hedge', 'tree_row', 'cone', 'kerb;parking_lane', 'kerb;bollard', 'yes' },
    aliases = { separation_kerb = 'bump', lane_separator = 'bump', surface = 'no', ['tree_row;kerb'] = 'tree_row', ['kerb;tree_row'] = 'tree_row', ['tree_row;kerb;parking_lane'] = 'tree_row', ['grass_verge;tree_row'] = 'tree_row', ['kerb;greenery'] = 'kerb' },
  }),

  marking = sided_allowlist('marking', {
    allowed = { 'solid_line', 'dashed_line', 'double_solid_line', 'barred_area', 'pictogram', 'surface' },
  }),

  traffic_mode = sided_allowlist('traffic_mode', {
    allowed = { 'no', 'motor_vehicle', 'parking', 'psv', 'bicycle', 'foot' },
    aliases = { ['foot;bicycle'] = 'foot', motorized = 'motor_vehicle', none = 'no' },
  }),

  --- Width of the buffer in metres, never rejected.
  buffer = { left = buffer_for_side('left'), right = buffer_for_side('right') },
}

return SANITIZE_ROAD_TAGS
