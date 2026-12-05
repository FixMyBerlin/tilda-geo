
---@param direction string
---@return number|nil
local function cardinal_direction_to_degree(direction)
  local direction_map = {
    ['north'] = 0,
    ['east'] = 90,
    ['south'] = 180,
    ['west'] = 270,
    ['n'] = 0,
    ['nne'] = 22,
    ['ne'] = 45,
    ['ene'] = 67,
    ['e'] = 90,
    ['ese'] = 112,
    ['se'] = 135,
    ['sse'] = 157,
    ['s'] = 180,
    ['ssw'] = 202,
    ['sw'] = 225,
    ['wsw'] = 247,
    ['w'] = 270,
    ['wnw'] = 292,
    ['nw'] = 315,
    ['nnw'] = 337,
  }
  return direction_map[string.lower(direction)]
end

return cardinal_direction_to_degree
