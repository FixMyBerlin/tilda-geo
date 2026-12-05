-- Raw `traffic_sign*` values of a way, read before any tag transform.
-- Internal only: the MapRoulette route of `malformed_traffic_sign` reads them from
-- `_todos_lines_traffic_sign_raw` to suggest the canonical value as a tag fix.
-- They are unsanitized, so they must never go into a published table.

local KEYS = { 'traffic_sign', 'traffic_sign:both', 'traffic_sign:forward', 'traffic_sign:backward' }

---@param tags OsmTags untransformed tags of the way
---@return table<string, string>|nil
local function raw_traffic_sign_tags(tags)
  local result = nil
  for _, key in ipairs(KEYS) do
    if tags[key] ~= nil then
      result = result or {}
      result[key] = tags[key]
    end
  end
  return result
end

return raw_traffic_sign_tags
