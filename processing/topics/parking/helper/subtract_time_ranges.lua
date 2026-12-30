local time_helper = require('topics.parking.helper.time_helper')

local WEEKDAYS = time_helper.WEEKDAYS
local ranges_to_string = time_helper.ranges_to_string
local compact_day_map = time_helper.compact_day_map
local merge_ranges = time_helper.merge_ranges
local subtract_ranges = time_helper.subtract_ranges
local build_day_map = time_helper.build_day_map

-- Detect prohibition entries
---@param entry string
---@return boolean
local function is_prohibition(entry)
  if not entry or type(entry) ~= 'string' then
    return false
  end

  return entry:match('^no_parking')
      or entry:match('^no_standing')
      or entry:match('^no_stopping')
end

-- The first bracket group of an entry that reads as times, next to groups like `(3 hours)`, `(only delivery)`
-- or `(except emergency)`, as day map with the position of the group.
---@param entry string
---@return table|nil day_map, integer|nil start, integer|nil finish
local function time_group(entry)
  local position = 1
  while true do
    local start, finish, cond = entry:find('%(([^()]*)%)', position)
    if not start then return nil end
    local map = build_day_map(cond)
    if map then return map, start, finish end
    position = finish + 1
  end
end

------------------------------------------------------------
-- Main Function: Subtract prohibition rules from other rules
------------------------------------------------------------

-- This function subtracts parking prohibition times from other parking condition times in the provided list. Prohibition rules or conditions without times remain unchanged.
-- Only the time group of an entry changes, other groups stay: `time_limited (3 hours) (Mo-Sa 08:00-20:00)` with `no_parking (Mo-Fr 08:00-12:00)`
-- => `time_limited (3 hours) (Mo-Fr 12:00-20:00; Sa 08:00-20:00)`.
-- Example:
-- { 'loading (09:00-20:00)', 'no_parking (14:00-18:00)' } => { 'loading (09:00-14:00,18:00-20:00)', 'no_parking (14:00-18:00)' }
---@param list string[]|nil The list containing parking conditions
---@return string[]|nil The list with adjusted time intervals, or the same list if no adjustments are necessary
function subtract_prohibitions(list)
  if not list or #list == 0 then
    return list
  end

  local prohibitions = {}
  for _, d in ipairs(WEEKDAYS) do
    prohibitions[d] = {}
  end

  -- Collect all prohibition intervals
  for _, entry in ipairs(list) do
    if is_prohibition(entry) then
      local map = time_group(entry)
      if map then
        for _,day in ipairs(WEEKDAYS) do
          for _,r in ipairs(map[day]) do
            table.insert(prohibitions[day], r)
          end
        end
      end
    end
  end

  for _,day in ipairs(WEEKDAYS) do
    prohibitions[day] = merge_ranges(prohibitions[day])
  end

  -- Apply subtraction to non-prohibition rules
  local result = {}
  for _, entry in ipairs(list) do
    if not is_prohibition(entry) then
      local base_map, start, finish = time_group(entry)
      if base_map then
        local day_time_map = {}
        local cut = false
        for _, day in ipairs(WEEKDAYS) do
          local str = ranges_to_string(subtract_ranges(base_map[day], prohibitions[day]))
          if str ~= ranges_to_string(base_map[day]) then cut = true end
          if str then
            day_time_map[day] = str
          end
        end

        -- Times without overlap keep their OSM text.
        -- A class that the prohibition covers completely is an exception to it (`taxi (08:00-20:00)` next to
        -- `no_stopping (08:00-20:00)`: no stopping, taxis excepted) and keeps its times.
        local new_cond = compact_day_map(day_time_map)
        if cut and new_cond ~= '' then
          entry = entry:sub(1, start - 1) .. '(' .. new_cond .. ')' .. entry:sub(finish + 1)
        end
      end
    end
    table.insert(result, entry)
  end
  return result
end

return subtract_prohibitions
