local SIGN_WAY_TAGS = require('topics.trafficSigns.helper.sign_way_tags_generated')

-- `access` is no key of the catalogue, but a supplementary sign like `1020-30` sets its value too.
local modifier_keys = { 'access' }
for _, key in ipairs(SIGN_WAY_TAGS.access_keys) do
  table.insert(modifier_keys, key)
end

--- The signs (`osmValuePart` of the converter catalogue) that the tags of a way state, with the number of
--- tags that state each, e.g. `{ ['274-30'] = 2 }` for `maxspeed=30` + `source:maxspeed=sign`. A sign beside
--- the road belongs more likely to a way whose tags state it.
---@param tags table
---@return table<string, integer>
local function way_sign_support(tags)
  local support = {}
  local function add(signs)
    for _, sign in ipairs(signs) do
      support[sign] = (support[sign] or 0) + 1
    end
  end

  for key, value in pairs(tags) do
    local signs = SIGN_WAY_TAGS.by_tag[key .. '=' .. value]
    if signs then add(signs) end
  end

  local modifier_values = {}
  for _, key in ipairs(modifier_keys) do
    local value = tags[key]
    if value and SIGN_WAY_TAGS.by_modifier[value] and not modifier_values[value] then
      modifier_values[value] = true
      add(SIGN_WAY_TAGS.by_modifier[value])
    end
  end

  return support
end

return way_sign_support
