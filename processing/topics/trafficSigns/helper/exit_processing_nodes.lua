local TRAFFIC_SIGN_KEYS = require('topics.helper.traffic_sign_keys')

---@param object table
---@return boolean
local function exit_processing_nodes(object)
  for _, key in ipairs(TRAFFIC_SIGN_KEYS) do
    if object.tags[key] then
      return false
    end
  end
  return true
end

return exit_processing_nodes
