local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string }

-- Tags shared by all non-bicycle route types (mtb, bus, foot, hiking).
local function route_result_tags(object)
  local tags = object.tags
  local result_tags = {
    route = tags.route,
    name = SANITIZE.safe_string(tags.name),
    ref = SANITIZE.safe_string(tags.ref),
    network = SANITIZE.safe_string(tags.network),
    operator = SANITIZE.safe_string(tags.operator),
    from = SANITIZE.safe_string(tags.from),
    to = SANITIZE.safe_string(tags.to),
    route_description = SANITIZE.safe_string(tags.description or tags['description:de']),
    website = SANITIZE.safe_string(tags.website),
    wikipedia = SANITIZE.safe_string(tags.wikipedia),
  }

  -- Same as bikeroutes: `/` keeps multiple colours in one value.
  if tags.colour ~= nil then
    result_tags.colours = string.gsub(tags.colour, ';', '/')
  end

  return result_tags, {}
end

return route_result_tags
