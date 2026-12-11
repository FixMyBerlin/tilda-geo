-- Shared sanitizers: every value we publish passes one of them, so the database never holds raw OSM values.
--
-- A sanitizer reads its key from the tags: `sanitizer(tags, rejected)`. It returns the value to publish
-- or `nil`. Given a `rejected` table, it records unknown raw values there under the OSM key it read
-- (`rejected[key] = raw`); result builders log that table as `SANITIZED_VALUE`. Decision code omits `rejected`.
-- Free text (`safe_string`) and traffic signs (`traffic_sign`) never reject anything; they take the value.
--
-- Topic sanitizers are built from `allowlist` in `<topic>/helper/sanitize_<topic>_tags.lua` (or at the top of
-- the topic's only result builder). That table also lists the shared sanitizers the topic uses, so a result
-- builder imports one table, named `SANITIZE`.

local sanitize_traffic_sign = require('topics.helper.sanitize_traffic_sign')
local parse_length = require('topics.helper.parse_length')
local sanitize_string = require('topics.helper.sanitize_string')
local to_semicolon_list = require('topics.helper.to_semicolon_list')

---@alias Sanitizer fun(tags: OsmTags, rejected: OsmTags|nil): string|nil
---@alias ValueCheck fun(value: string|nil, key: string, rejected: OsmTags|nil): string|nil

---@class CheckOptions
---@field allowed string[] values that are published as they are
---@field aliases table<string, string>|nil OSM values published as the given value (`earth = 'ground'`)
---@field ignored string[]|nil known values that become `nil` without a record in `rejected`

---@class AllowlistOptions: CheckOptions
---@field key string|nil OSM key the sanitizer reads
---@field keys string[]|nil OSM keys the sanitizer reads, the first one with a value wins (instead of `key`)

---@param list string[]|nil
---@return table<string, true>
local function to_set(list)
  local set = {}
  for _, value in ipairs(list or {}) do set[value] = true end
  return set
end

--- Builds a check for a value that was read elsewhere (sides, fallbacks, derived values).
--- Use `allowlist` when the sanitizer reads its value from one key or a fixed list of keys.
---@param options CheckOptions
---@return ValueCheck
local function check(options)
  local allowed_set = to_set(options.allowed)
  local ignored_set = to_set(options.ignored)
  local aliases = options.aliases or {}

  return function(value, key, rejected)
    if value == nil then return nil end
    if allowed_set[value] then return value end
    local alias = aliases[value]
    if alias then return alias end
    if rejected and not ignored_set[value] then
      rejected[key] = value
    end
    return nil
  end
end

--- Builds a sanitizer that publishes only `allowed` (and `aliases`) values of `key`, or of the first of `keys` with a value.
---@param options AllowlistOptions
---@return Sanitizer
local function allowlist(options)
  local value_check = check(options)
  local key = options.key
  if key then
    return function(tags, rejected)
      return value_check(tags[key], key, rejected)
    end
  end

  local keys = options.keys
  assert(keys, 'sanitize allowlist needs `key` or `keys`')
  return function(tags, rejected)
    for i = 1, #keys do
      local read_key = keys[i]
      local value = tags[read_key]
      if value ~= nil then
        return value_check(value, read_key, rejected)
      end
    end
    return nil
  end
end

local SURFACE_CHECK = check({
  allowed = {
    -- Common
    'asphalt',
    -- Unspecific
    'paved', 'unpaved',
    -- Concrete
    'concrete', 'concrete:plates', 'concrete:lanes',
    -- Stone/brick types
    'paving_stones', 'paving_stones:lanes', 'sett', 'bricks', 'stone',
    -- Ground/earthy
    'ground', 'grass', 'sand', 'compacted', 'fine_gravel', 'gravel', 'pebblestone',
    -- Material
    'wood', 'woodchips', 'metal', 'metal_grid', 'plastic', 'rubber', 'grass_paver',
  },
  aliases = {
    -- Ground
    earth = 'ground', mud = 'ground', clay = 'ground', dirt = 'ground',
    ['dirt/sand'] = 'ground',
    -- Sett
    cobblestone = 'large_sett',
    unhewn_cobblestone = 'large_sett',
    ['cobblestone:flattened'] = 'large_sett',
    -- Stone
    rock = 'stone', ['stone:plates'] = 'stone',
    -- Paving Stones (we don't publish `paving_stones:length` for now because we don't use it)
    ['paving_stones:20'] = 'paving_stones',
    ['paving_stones:30'] = 'paving_stones',
    -- Other
    tartan = 'rubber',
  },
  ignored = { 'ice', 'snow', 'salt' },
})

--- Surface for `value` read from `key`; `sett` is split by `sett:length`
--- (https://wiki.openstreetmap.org/wiki/Tag:surface%3Dsett#Size).
---@param value string|nil
---@param sett_length string|nil
---@param key string
---@param rejected OsmTags|nil
---@return string|nil
local function surface_value(value, sett_length, key, rejected)
  if value == 'sett' then
    local size = parse_length(sett_length)
    if size and size <= 0.08 then return 'mosaic_sett' end
    if size and size <= 0.13 then return 'small_sett' end
    if size and size > 0.13 then return 'large_sett' end
  end
  return SURFACE_CHECK(value, key, rejected)
end

local OPERATOR_TYPE_CHECK = check({
  allowed = { 'public', 'private' },
  -- DOCs: to revalidate this query, use…
  -- curl -g https://postpass.geofabrik.de/api/0.2/interpreter --data-urlencode 'options[geojson]=false' --data-urlencode 'data=
  --   SELECT line.tags->>'operator:type' AS operator_type, COUNT(*) AS way_count
  --   FROM postpass_line AS line WHERE line.tags ? 'highway' GROUP BY line.tags->>'operator:type' ORDER BY way_count DESC'
  aliases = { government = 'public', council = 'public', university = 'public', business = 'private', privat = 'private', private_non_profit = 'private', military = 'private' },
})

local ONEWAY_ROAD_CHECK = check({
  allowed = { 'yes' },
  aliases = { ['-1'] = 'yes' },
  ignored = { 'no' },
})

---@class SanitizeTags
local SANITIZE_TAGS = {
  check = check,
  allowlist = allowlist,

  --- Free text, never rejected.
  ---@param value string|nil
  ---@return string|nil
  safe_string = function(value)
    return sanitize_string(value)
  end,

  --- Free text, never rejected.
  ---@param value string|nil
  ---@return string|nil
  traffic_sign = function(value)
    return sanitize_traffic_sign(value)
  end,

  --- Mapillary image ids (digits) from several tag values, each may hold a `;` list: sorted, without
  --- duplicates, joined with `;`. Other values are tagging errors; they are dropped and recorded under `key`.
  ---@param values (string|nil)[]
  ---@param key string published field, the key for `rejected`
  ---@param rejected OsmTags|nil
  ---@return string|nil
  mapillary_ids = function(values, key, rejected)
    local list = to_semicolon_list(values)
    if not list then return nil end
    local ids = {}
    for value in list:gmatch('[^;]+') do
      local id = value:match('^%s*(%d+)%s*$')
      if id then
        table.insert(ids, id)
      elseif rejected then
        rejected[key] = value
      end
    end
    return to_semicolon_list(ids)
  end,

  --- The lifecycle values our lifecycle transformations write; other `lifecycle` values from OSM are dropped.
  lifecycle = allowlist({
    key = 'lifecycle',
    allowed = { 'construction', 'construction_no_access', 'blocked', 'temporary' },
  }),

  ---@param tags OsmTags
  ---@return string|nil
  road_name = function(tags)
    return sanitize_string(tags.name or tags.ref or tags['is_sidepath:of:name'] or tags['street:name'])
  end,

  -- `-1` becomes `yes`: the published line is reversed (see `roads_bikelanes/helper/line_direction.lua`).
  ---@type Sanitizer
  oneway_road = function(tags, rejected)
    local oneway = ONEWAY_ROAD_CHECK(tags.oneway, 'oneway', rejected)
    if oneway == 'yes' and tags.dual_carriageway == 'yes' then
      return 'yes_dual_carriageway'
    end
    return oneway
  end,

  -- `-1` becomes `yes`: the published line is reversed (see `roads_bikelanes/helper/line_direction.lua`).
  oneway_bicycle = allowlist({
    key = 'oneway:bicycle',
    allowed = { 'yes', 'no' },
    aliases = { ['-1'] = 'yes' },
  }),

  bridge = allowlist({
    key = 'bridge',
    allowed = { 'yes' },
    ignored = { 'no' },
  }),

  -- OSM `tunnel=building_passage` is a passage through a building, not a road tunnel,
  -- but it is still a tunnel for map styling and filtering.
  tunnel = allowlist({
    key = 'tunnel',
    allowed = { 'yes' },
    aliases = { building_passage = 'yes' },
    ignored = { 'no' },
  }),

  access = allowlist({
    key = 'access',
    allowed = { 'no', 'private', 'permissive', 'permit', 'employees', 'customers', 'delivery', 'destination', 'residents', 'public' },
    aliases = { yes = 'public', construction = 'private' },
  }),

  ---@type Sanitizer
  surface = function(tags, rejected)
    return surface_value(tags.surface, tags['sett:length'], 'surface', rejected)
  end,

  --- Sanitized surface for a value from another key (`surface:bicycle`, `surface:right`, …), with the way's `sett:length`.
  --- `nil` for values outside the allowlist, so callers can fall back to the next value.
  ---@param value string|nil
  ---@param tags OsmTags
  ---@return string|nil
  allowed_surface = function(value, tags)
    return surface_value(value, tags['sett:length'], 'surface')
  end,

  --- `operator:type`, else `operator=private|public`.
  ---@type Sanitizer
  operator_type = function(tags, rejected)
    local value = tags['operator:type']
    if value == nil then
      if tags.operator == 'private' or tags.operator == 'public' then return tags.operator end
      return nil
    end
    return OPERATOR_TYPE_CHECK(value, 'operator:type', rejected)
  end,

  indoor = allowlist({
    key = 'indoor',
    allowed = { 'yes' },
    ignored = { 'no' },
  }),
  informal = allowlist({
    key = 'informal',
    allowed = { 'yes' },
    ignored = { 'no', 'unknown' },
  }),
  covered = allowlist({
    key = 'covered',
    allowed = { 'yes', 'partial' },
    ignored = { 'no' },
  }),

  ---@param tags OsmTags
  ---@return string|nil
  covered_or_indoor = function(tags)
    -- Arcades are open on one side; we still treat them as covered.
    if tags.covered == 'yes' or tags.covered == 'arcade' then
      return 'covered'
    elseif tags.covered == 'partial' then
      return 'partial'
      -- Note: indoor=partial used <10 times
    elseif tags.indoor == 'yes' then
      return 'indoor'
    end
    return nil
  end,
}

return SANITIZE_TAGS
