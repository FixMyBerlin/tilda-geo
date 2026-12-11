local sanitize_string = require('topics.helper.sanitize_string')

--- Remove all whitespaces after delimeters
---@param traffic_sign string
---@return string
local function strip_whitespaces(traffic_sign)
  local stripped = string.gsub(traffic_sign, ', ', ',')
  stripped = string.gsub(stripped, '; ', ';')
  return stripped
end

--- Remove empty signs: `DE:244.1;,1020-30` → `DE:244.1,1020-30`.
--- In a run of delimiters the last one wins, leading and trailing delimiters are dropped.
---@param traffic_sign string
---@return string
local function strip_empty_signs(traffic_sign)
  local stripped = string.gsub(traffic_sign, '[;,]+', function(run)
    return string.sub(run, -1)
  end)
  stripped = string.gsub(stripped, '^[;,]+', '')
  stripped = string.gsub(stripped, '[;,]+$', '')
  return stripped
end

--- Supplementary signs (Zusatzzeichen 1000–1099) belong to the sign before them and follow it after `,`:
--- `DE:244.1;1020-30` → `DE:244.1,1020-30`, `DE:260;DE:1020-30` → `DE:260,1020-30`.
---@param traffic_sign string
---@return string
local function attach_supplementary_signs(traffic_sign)
  local attached = string.gsub(traffic_sign, ';DE:(10%d%d)%f[%D]', ',%1')
  attached = string.gsub(attached, ';(10%d%d)%f[%D]', ',%1')
  return attached
end

--- The country prefix is written once, at the start: `DE:239;DE:240` → `DE:239;240`.
---@param traffic_sign string
---@return string
local function strip_repeated_prefix(traffic_sign)
  local stripped = string.gsub(traffic_sign, '([;,])DE:', '%1')
  return stripped
end

--- sanitize a traffic sign value by stripping whitespaces and empty signs, attaching supplementary signs,
--- writing the country prefix once and sanitizing the string
---@param value string
---@return string|nil
local function sanitize_value(value)
  return sanitize_string(strip_repeated_prefix(attach_supplementary_signs(strip_empty_signs(strip_whitespaces(value)))))
end

local SUBSTITUTIONS = {
  ['^DE: '] = 'DE:',
  ['^DE%.'] = 'DE:',
  ['^D:'] = 'DE:',
  ['^D%.'] = 'DE:',
  ['^de:'] = 'DE:',
  ['^DE1'] = 'DE:1',
  ['^DE2'] = 'DE:2',
  ['^2'] = 'DE:2',
  ['^1'] = 'DE:1',
  -- These patterns could handle all the above in a more generalized way
  -- ['^DE?[:.]%s?'] = 'DE:',
  -- ['^de?[:.]%s?'] = 'DE:'
  -- ['^DE(%d)'] = 'DE:%1'
  -- ['^(%d)'] = 'DE:%1'
}

--- Cleanup the `traffic_sign=*` tag
---@param traffic_sign string|nil
---@return string|nil
local function sanitize_traffic_sign_uncached(traffic_sign)
  if traffic_sign == nil then
    return nil
  end
  if traffic_sign == 'no' or traffic_sign == 'none' then
    return 'none'
  end

  -- This is the correct tagging, all traffic signs should start with DE:
  -- DOCS: patterns with '^' target beginning of string
  if string.find(traffic_sign, '^DE:%S') then
    return sanitize_value(traffic_sign)
  end

  for pattern, substitude in pairs(SUBSTITUTIONS) do
    local val, n = string.gsub(traffic_sign, pattern, substitude)
    if n > 0 then
      return sanitize_value(val)
    end
  end

  -- Allow free text traffic sign but cleaned up.
  return sanitize_string(traffic_sign)
end

-- Results by raw value. The same few thousand values come up on millions of ways, and a way asks for
-- its sign several times; `false` stands for a `nil` result.
local cache = {}

---@param traffic_sign string|nil
---@return string|nil
local function sanitize_traffic_sign(traffic_sign)
  if traffic_sign == nil then return nil end
  local cached = cache[traffic_sign]
  if cached == nil then
    cached = sanitize_traffic_sign_uncached(traffic_sign) or false
    cache[traffic_sign] = cached
  end
  return cached or nil
end

return sanitize_traffic_sign
