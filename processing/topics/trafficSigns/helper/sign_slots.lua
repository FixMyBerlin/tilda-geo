local derive_traffic_signs = require('topics.helper.derive_traffic_signs')

--- Way tags → one sign per travel direction of the way.
--- `traffic_sign` without a direction suffix counts for the travel direction(s) of the way and is
--- overruled by `traffic_sign:forward` / `traffic_sign:backward`.
---@param tags table
---@param oneway 'yes'|'-1'|'no'
---@return { forward: string|nil, backward: string|nil, malformed: boolean }
local function sign_slots(tags, oneway)
  local signs = derive_traffic_signs(tags)
  local base = signs['traffic_sign']
  local forward = signs['traffic_sign:forward']
  local backward = signs['traffic_sign:backward']

  if forward == nil and backward == nil then
    if base == nil then
      return { forward = nil, backward = nil, malformed = false }
    end
    return {
      forward = oneway ~= '-1' and base or nil,
      backward = oneway ~= 'yes' and base or nil,
      malformed = false,
    }
  end

  return {
    forward = forward or base,
    backward = backward,
    malformed = base ~= nil and forward ~= nil and base ~= forward,
  }
end

return sign_slots
