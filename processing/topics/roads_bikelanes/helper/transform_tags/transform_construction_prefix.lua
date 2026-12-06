local has_prefix = require('topics.helper.has_prefix')
local SIDE_LIFECYCLE = require('topics.roads_bikelanes.helper.transform_tags.side_lifecycle')

-- Mutate the input to transform `construction:bicycle_road=yes` to be `bicycle_road=yes`.
-- - Overwrites an existing `bicycle_road` and deletes the original `construction:*` values because they are now obsolete
-- Docs: https://wiki.openstreetmap.org/wiki/Lifecycle_prefix#Common_prefixes
---@param dest_tags OsmTags The input table of OSM tags to mutate in-place
local function transform_construction_prefix(dest_tags)
  -- First pass: collect all construction keys to avoid modifying table during iteration
  local construction_keys = {}
  for key, value in pairs(dest_tags) do
    if has_prefix(key, 'construction:') then
      construction_keys[key] = value
    end
  end

  -- Second pass: process the construction keys
  for key, value in pairs(construction_keys) do
    -- Remove the 'construction:' (13 chars + 1) prefix to get the base tag name
    local base_tag = key:sub(14)

    -- Add the tag without the construction prefix
    dest_tags[base_tag] = value
    -- Delete the prefixed tag
    dest_tags[key] = nil

    -- Add the lifecycle-tag to track this modification
    -- Place it at the right 'layer' based on the base tag structure
    if SIDE_LIFECYCLE.is_side_key(base_tag) then
      -- For cycleway[:SIDE], sidewalk[:SIDE] -> cycleway[:SIDE]:lifecycle, sidewalk[:SIDE]:lifecycle
      dest_tags[base_tag .. ':lifecycle'] = 'construction'
    else
      -- For highway, bicycle_road, etc. -> lifecycle
      dest_tags['lifecycle'] = 'construction'
    end
  end
end

return transform_construction_prefix
