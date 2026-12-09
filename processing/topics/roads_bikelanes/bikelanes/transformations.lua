local merge_table = require('topics.helper.merge_table')
local SET = require('topics.helper.sets')
local highway_classes = require('topics.helper.highway_classes')
local road_classification_road_value = require('topics.roads_bikelanes.roads.road_classification_road_value')

---@class CenterLineTransformation
---@field highway string
---@field prefix string
---@field direction_reference 'self' | 'parent'
---@field filter fun(tags: OsmTags): boolean

local CenterLineTransformation = {}
CenterLineTransformation.__index = CenterLineTransformation

---@param args table
---@return CenterLineTransformation
function CenterLineTransformation.new(args)
  local self = setmetatable({}, CenterLineTransformation)
  local mandatory = { 'highway', 'prefix', 'direction_reference' }
  for _, v in ipairs(mandatory) do
    if args[v] == nil then
      error('Missing mandatory argument ' .. v .. ' for CenterLineTransformation')
    end
    self[v] = args[v]
  end
  self.filter = args.filter or function(_) return true end
  return self
end

-- Unnest the sides from tags for a given transformation. Examples:
-- Case 1 (Main key):
-- - `cycleway:both` -> `cycleway`
--   `<prefix>:<infix>` -> `<prefix>`
-- - `source:cycleway:both` -> `source`
--   `<metaPrefix>:<prefix>:<infix>` -> `<metaPrefix>`
-- Case 2 (Sub-key):
-- - `cycleway:left:width` -> `width`
--   `<prefix>:<infix>:SUFFIX` -> `SUFFIX`
-- - `source:cycleway:left:width` -> `source:width`
--   `<metaPrefix>:<prefix>:<infix>:SUFFIX` -> `<metaPrefix>:SUFFIX`
local SIDE_INFIXES = SET.set({ 'left', 'right', 'both' })

-- Meta-prefixes that get transformed along with the main prefix (e.g., source:cycleway:width -> source:width)
local META_PREFIXES = { 'source:', 'note:' }

-- The tags whose key starts with `prefix`, `source:<prefix>` or `note:<prefix>`, as parallel arrays in
-- `pairs` order. `unnest_prefixed_tags` only ever matches these, so it runs over this short list
-- instead of all tags.
---@param tags OsmTags
---@param prefix string
---@return string[] keys
---@return string[] values
local function collect_prefixed_tags(tags, prefix)
  local keys, values, count = {}, {}, 0
  local source_prefix = META_PREFIXES[1] .. prefix
  local note_prefix = META_PREFIXES[2] .. prefix
  local has_prefix = osm2pgsql.has_prefix
  for key, val in pairs(tags) do
    if has_prefix(key, prefix) or has_prefix(key, source_prefix) or has_prefix(key, note_prefix) then
      count = count + 1
      keys[count] = key
      values[count] = val
    end
  end
  return keys, values
end

---@param keys string[] tag keys from `collect_prefixed_tags`
---@param values string[] tag values from `collect_prefixed_tags`
---@param prefix string prefix to look for e.g. `cycleway`
---@param infix string? infix to look for either a side e.g. `:left`, `:right`, `:both` or `''`
---@param dest OsmTags? destination table to write to
---@param metaPrefix string? optional meta-prefix to look for e.g. `source:` or `note:`
---@return OsmTags
local function unnest_prefixed_tags(keys, values, prefix, infix, dest, metaPrefix)
  dest = dest or {}
  local metaPrefixString = metaPrefix or ''
  local fullPrefix = metaPrefixString .. prefix .. infix
  local prefixLen = string.len(fullPrefix)

  for index = 1, #keys do
    local key = keys[index]
    if osm2pgsql.has_prefix(key, fullPrefix) then
      local val = values[index]
      if key == fullPrefix then
        -- Case 1: Main key - the primary key itself with its side
        -- Examples:
        --   fullPrefix = 'cycleway:both', key = 'cycleway:both' -> dest['cycleway'] = val
        --   fullPrefix = 'source:cycleway:both', key = 'source:cycleway:both' -> dest['source'] = val
        local destinationKey = metaPrefix and metaPrefixString:sub(1, -2) or prefix
        dest[destinationKey] = val
        dest._infix = infix
      else
        -- Case 2: Sub-key - a property/sub-key of the main key
        -- Examples:
        --   fullPrefix = 'cycleway:left', key = 'cycleway:left:width' -> extractedSuffix = 'width' -> dest['width'] = val
        --   fullPrefix = 'source:cycleway:left', key = 'source:cycleway:left:width' -> extractedSuffix = 'width' -> dest['source:width'] = val
        -- Offset of 2 due to 1-indexing and for removing the ':'
        local extractedSuffix = string.sub(key, prefixLen + 2)
        local suffixKey = string.match(extractedSuffix, '[^:]*')
        -- Validate: make sure that the first part of the suffix (`suffixKey`) is not an `infix`
        if infix ~= '' or not SIDE_INFIXES[suffixKey] then
          local destinationKey = metaPrefix and (metaPrefixString .. extractedSuffix) or extractedSuffix
          dest[destinationKey] = val
          dest._infix = infix
        end
      end
    end
  end
  return dest
end

-- tags that get projected based on the direction suffix e.g `:forward` or `:backward`
local directedTags = {
  -- these are tags that get copied from the parent
  parent = {
    'cycleway:lanes', -- becomes tags.lanes after transformation
    'bicycle:lanes',
    -- TBD: See https://github.com/FixMyBerlin/private-issues/issues/2791
    -- 'width:lanes',
    -- 'surface:lanes',
    -- 'surface:colour:lanes',
    -- 'smoothness:lanes',
    -- 'source:width:lanes',
  },
  -- these are tags that get copied from the cycleway itself
  self = {
    'traffic_sign'
  }
}

-- https://wiki.openstreetmap.org/wiki/Forward_%26_backward,_left_%26_right
local sideToDirection = {
  [''] = '',
  both = '',
  left = ':backward',
  right = ':forward',
}

-- convert all `directedTags` from `[directedTags:direction]=val` -> `[directedTags]=val`
---@param cycleway table
---@param direction_reference 'self' | 'parent' whether directions refer to the cycleway or its parent
---@return table
local function convert_directed_tags(cycleway, direction_reference)
  local parent = cycleway._parent
  local side = cycleway._side
  -- project directed keys from the center line
  for _, key in ipairs(directedTags.parent) do
    local directedKey = key .. sideToDirection[side]
    cycleway[key] = cycleway[key] or parent[key] or parent[directedKey]
  end
  -- project directed keys from the side
  for _, key in ipairs(directedTags.self) do
    if direction_reference == 'self' then
      cycleway[key] = cycleway[key] or cycleway[key .. ':forward']
    elseif direction_reference == 'parent' then
      local directedKey = key .. sideToDirection[side]
      cycleway[key] = cycleway[key] or cycleway[directedKey]
    end
  end
  return cycleway
end

---@class TransformedObject
---@field _side 'self' | 'left' | 'right'
---@field _prefix string? prefix of the transformation (e.g., 'cycleway', 'sidewalk')
---@field _parent OsmTags? original tags from the parent object
---@field parent_road string? TILDA `road` of the parent centerline
---@field _infix string? infix that was matched (e.g., ':left', ':both', '')
---@field highway string highway value for the transformed object
--- Additional tags from unnesting (e.g., width, source:width, note, traffic_sign, etc.) are also present

local SIDES = { 'left', 'right' }

-- Returns an array of transformed objects in order: [self, left, right, ...]
---@param tags OsmTags input tags to transform
---@param transformations CenterLineTransformation[] array of CenterLineTransformation objects
---@return TransformedObject[] array of transformed objects in order: [self, left, right, ...]
local function get_transformed_objects(tags, transformations)
  local center = merge_table({}, tags)
  center._side = 'self'

  -- Don't transform paths only unnest tags prefixed with `cycleway`
  if highway_classes.sidepath_highway_classes[tags.highway] then
    local keys, values = collect_prefixed_tags(tags, 'cycleway')
    unnest_prefixed_tags(keys, values, 'cycleway', '', center)
    for _, metaPrefix in ipairs(META_PREFIXES) do
      unnest_prefixed_tags(keys, values, 'cycleway', '', center, metaPrefix)
    end

    if tags['oneway:bicycle'] ~= 'no' then
      if center.oneway == 'yes' then
        center.traffic_sign = center.traffic_sign or center['traffic_sign:forward']
      elseif center.oneway == '-1' then
        center.traffic_sign = center.traffic_sign or center['traffic_sign:backward']
      end
    end

    return { center }
  end

  local results = { center }
  local parent_road = nil
  for _, transformation in ipairs(transformations) do
    if tags.highway ~= transformation.highway then
      local prefix = transformation.prefix
      local keys, values = collect_prefixed_tags(tags, prefix)
      parent_road = parent_road or road_classification_road_value(tags)
      for _, side in ipairs(SIDES) do
        local new_obj = {
          _prefix = prefix,
          _side = side,
          _parent = tags,
          parent_road = parent_road,
          -- REFACTORING: This should be `_highway`, see https://github.com/FixMyBerlin/private-issues/issues/2236
          highway = transformation.highway
        }

        -- We look for tags with the following hierarchy: `prefix:side` > `prefix:both` > `prefix`
        -- thus a more specific tag will always overwrite a more general one
        local side_infix = ':' .. side
        unnest_prefixed_tags(keys, values, prefix, '', new_obj)
        unnest_prefixed_tags(keys, values, prefix, ':both', new_obj)
        unnest_prefixed_tags(keys, values, prefix, side_infix, new_obj)

        -- Also unnest meta-prefixed tags like `source:cycleway:left:width` -> `source:width`
        -- Meta-prefixed tags are processed after regular tags and will overwrite them.
        -- Example: `cycleway:left:source:width=foo` -> `source:width=foo`, then
        --          `source:cycleway:left:width=bar` -> `source:width=bar` (overwrites foo)
        for _, metaPrefix in ipairs(META_PREFIXES) do
          unnest_prefixed_tags(keys, values, prefix, '', new_obj, metaPrefix)
          unnest_prefixed_tags(keys, values, prefix, ':both', new_obj, metaPrefix)
          unnest_prefixed_tags(keys, values, prefix, side_infix, new_obj, metaPrefix)
        end

        -- This condition checks if we actually projected something
        if new_obj._infix ~= nil then
          if transformation.filter(new_obj) then
            convert_directed_tags(new_obj, transformation.direction_reference)
            table.insert(results, new_obj)
          end
        end
      end
    end
  end

  return results
end

return {
  new = CenterLineTransformation.new,
  get_transformed_objects = get_transformed_objects,
}
