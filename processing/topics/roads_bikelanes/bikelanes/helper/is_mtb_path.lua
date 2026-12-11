local SET = require('topics.helper.sets')
local has_tag_with_prefix = require('topics.helper.has_tag_with_prefix')

local MTB_SURFACES = SET.set({ 'ground', 'dirt', 'fine_gravel', 'gravel', 'pebblestone', 'earth' })

-- A `highway=path` that is meant for mountain bikes, not for an everyday cycle network.
-- Used by the category `needsClarification` and the todo `unexpected_highway_path`, which must agree.
---@param tags OsmTags
---@return boolean
local function is_mtb_path(tags)
  return has_tag_with_prefix(tags, 'mtb:') or tags.mtb == 'yes' or MTB_SURFACES[tags.surface] == true
end

return is_mtb_path
