local has_prefix = require('topics.helper.has_prefix')
local SIDE_KEYS = require('topics.helper.side_keys')

-- Keys whose lifecycle belongs to a side of the centerline, not to the road:
-- `cycleway:right:lifecycle` becomes the `lifecycle` of the right bikelane (see `bikelanes/transformations.lua`).

---@param key string
---@return boolean `true` for `cycleway`, `cycleway:*`, `sidewalk`, `sidewalk:*`
local function is_side_key(key)
  for _, prefix in ipairs(SIDE_KEYS.prefixes) do
    if key == prefix or has_prefix(key, prefix .. ':') then return true end
  end
  return false
end

return {
  side_keys = SIDE_KEYS.side_keys,
  is_side_key = is_side_key,
}
