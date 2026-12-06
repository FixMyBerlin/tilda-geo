local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

---@alias DeriveSurfaceSource 'tag'
---@alias DeriveSurfaceConfidence 'high'
---@class DeriveSurfaceResultEmpty
---@field surface nil
---@field surface_source nil
---@field surface_confidence nil
---@class DeriveSurfaceResultTag
---@field surface string
---@field surface_source DeriveSurfaceSource
---@field surface_confidence DeriveSurfaceConfidence
---@alias DeriveSurfaceResult DeriveSurfaceResultEmpty|DeriveSurfaceResultTag

-- Tells a rejected `surface` from an ignored one (`ice`, `snow`, `salt`): both are `nil`, but only the ignored
-- value keeps `surface_source` and `surface_confidence`.
local rejected_scratch = {}

---@param tags OsmTags
---@param rejected OsmTags|nil unknown `surface` values are recorded here
---@return DeriveSurfaceResult
local function surface_direct(tags, rejected)
  if tags.surface ~= nil then
    local surface_source = 'tag'
    local surface_confidence = 'high'

    local surface = SANITIZE_TAGS.surface(tags, rejected_scratch)
    local rejected_value = rejected_scratch.surface
    if rejected_value ~= nil then
      rejected_scratch.surface = nil
      if rejected then rejected.surface = rejected_value end
      return { surface = nil, surface_source = nil, surface_confidence = nil, }
    end

    return { surface = surface, surface_source = surface_source, surface_confidence = surface_confidence, }
  end

  return { surface = nil, surface_source = nil, surface_confidence = nil, }
end

---@param tags OsmTags
---@param rejected OsmTags|nil unknown `surface` values are recorded here
---@return DeriveSurfaceResult
local function derive_surface(tags, rejected)
  return surface_direct(tags, rejected)
end

return derive_surface
