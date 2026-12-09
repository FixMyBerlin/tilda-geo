local DIRECTION_SIDE = require('topics.helper.direction_side')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

local DIRECTION = SANITIZE_TAGS.allowlist({
  key = 'direction',
  allowed = { 'forward', 'backward', 'both' },
})

-- Helper transform `direction` tags to our left|right|both schema.
-- If no `direction=*` is found, we assume `both`.
-- Some tags use a completely different approach to specify left/right with a additional tag `direction=forward|backward|both`.
-- We transform those tags to be able to use our standard `tag=left|right|both` transformation so we can treat all objects the same.
-- An invalid `direction=*` is recorded in `rejected` and the tags stay untouched.
---@param source_dest table<string, string|nil>
---@param key string
---@param rejected OsmTags
local function transform_point_direction_tags(source_dest, key, rejected)
  local raw = source_dest.direction
  local valid_direction_key = DIRECTION(source_dest, rejected)

  if raw ~= nil and valid_direction_key == nil then return end

  local direction_key = valid_direction_key or 'both'
  local side = DIRECTION_SIDE.direction_to_side(direction_key) or 'both'
  source_dest[key] = side
end

return transform_point_direction_tags
