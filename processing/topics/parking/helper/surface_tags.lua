local SANITIZE_TAGS = require('topics.helper.sanitize_tags')
local THIS_OR_THAT = require('topics.parking.parkings.helper.this_or_that')

-- Tells a rejected surface from an ignored one (`ice`, `snow`, `salt`) without allocating a table per call.
local SURFACE_PROBE = {}

--- Creates surface_tags table with value, confidence, and source
--- Only sets confidence and source when value is present
--- A rejected value (not ignored) has no value but keeps confidence and source, and is recorded in `rejected`.
---@param tags table<string, string|nil> Object tags containing surface information
---@param rejected OsmTags|nil
---@return {value: string|nil, confidence: string|nil, source: string|nil}
local function surface_tags(tags, rejected)
  SURFACE_PROBE.surface = nil
  local surface_value = SANITIZE_TAGS.surface(tags, SURFACE_PROBE)
  local original_tag_value = tags.surface

  if surface_value == nil then
    if SURFACE_PROBE.surface == nil then
      return { value = nil, confidence = nil, source = nil }
    end
    if rejected then rejected.surface = SURFACE_PROBE.surface end
    return { value = nil, confidence = 'high', source = 'tag_transformed' }
  end

  return {
    value = surface_value,
    confidence = 'high',
    source = original_tag_value == surface_value and 'tag' or 'tag_transformed',
  }
end

--- Creates surface_tags with parent fallback support
--- Uses primary tags first, falls back to parent tags if primary has no surface
--- Only sets confidence and source when value is present
---@param tags table<string, string|nil> Primary object tags containing surface information
---@param parent_tags table<string, string|nil> Parent tags to use as fallback
---@return {value: string|nil, confidence: string|nil, source: string|nil}
local function surface_tags_with_parent(tags, parent_tags)
  local primary_surface_tags = surface_tags(tags)
  local parent_surface_tags = surface_tags(parent_tags)

  -- Adjust parent source to use 'parent_highway_tag' prefix instead of 'tag'
  if parent_surface_tags.source then
    parent_surface_tags.source = parent_surface_tags.source == 'tag' and 'parent_highway_tag' or 'parent_highway_tag_transformed'
    parent_surface_tags.confidence = 'medium'
  end

  return THIS_OR_THAT.value_confidence_source(primary_surface_tags, parent_surface_tags)
end

return {
  surface_tags = surface_tags,
  surface_tags_with_parent = surface_tags_with_parent,
}
