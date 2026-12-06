-- Zone signs by zone class. `325` and `242` are the living street and pedestrian zone signs without their
-- sub-number. A sign is matched by its exact number, so `325.2` (end of a living street) is no zone sign.
local ZONE_SIGNS = {
  speed = { '274.1' },
  bicycle = { '244.3' },
  living = { '325.1', '325' },
  pedestrian = { '242.1', '242' },
  parking = { '290.1', '314.1' },
}

local zone_class_by_number = {}
for zone_class, numbers in pairs(ZONE_SIGNS) do
  for _, number in ipairs(numbers) do
    zone_class_by_number[number] = zone_class
  end
end

--- Number of one sign of a sanitized value: `DE:274.1-20` gives `274.1`, `DE:325.2` gives `325.2`.
---@param sign string
---@return string|nil
local function sign_number(sign)
  local without_prefix = sign:gsub('^%s*DE:', ''):gsub('^%s+', '')
  return without_prefix:match('^%d+%.?%d*')
end

--- Whether a sanitized value (signs separated by `;` or `,`) has a sign of the zone class.
---@param value string|nil
---@param zone_class string
---@return boolean
local function has_class(value, zone_class)
  if value == nil then return false end
  for sign in string.gmatch(value, '[^,;]+') do
    if zone_class_by_number[sign_number(sign)] == zone_class then return true end
  end
  return false
end

--- Whether the first sign of a sanitized value is a zone sign, the sign that the zone rules read.
---@param value string|nil
---@return boolean
local function first_is_zone(value)
  if value == nil then return false end
  local first = string.match(value, '[^,;]+')
  if first == nil then return false end
  return zone_class_by_number[sign_number(first)] ~= nil
end

return {
  has_class = has_class,
  first_is_zone = first_is_zone,
}
