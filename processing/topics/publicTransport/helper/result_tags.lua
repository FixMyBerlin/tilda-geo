local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string }

local function result_tags_public_transport(tags)
  local category

  -- Bus first so a stop that is both bus stop and rail stop keeps the (more specific) rail category.
  if tags.highway == 'bus_stop' then
    category = 'bus_stop'
  end
  if tags.railway == 'station' or tags.railway == 'halt' then
    category = 'railway_station'
  end
  if tags.amenity == 'ferry_terminal' then
    category = 'ferry_station'
  end
  if tags.station == 'subway' then
    category = 'subway_station'
  end
  if tags.station == 'light_rail' then
    category = 'light_rail_station'
  end
  if tags.railway == 'tram_stop' then
    category = 'tram_station'
  end
  if category == nil then
    category = 'undefined'
  end

  local result_tags = {
    category = category,
    name = SANITIZE.safe_string(tags.name),
    operator = SANITIZE.safe_string(tags.operator),
    wikidata = SANITIZE.safe_string(tags.wikidata),
    wikipedia = SANITIZE.safe_string(tags.wikipedia),
    description = SANITIZE.safe_string(tags.description or tags.note),
    network = SANITIZE.safe_string(tags.network),
    network_short = SANITIZE.safe_string(tags['network:short']),
  }

  return result_tags, {}
end

return result_tags_public_transport
