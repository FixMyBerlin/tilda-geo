local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string }

local function result_tags_places(tags)
  local result_tags = {
    place = tags.place,
    capital = SANITIZE.safe_string(tags.capital),
    population_date = SANITIZE.safe_string(tags['population:date']),
    admin_level = tonumber(tags.admin_level),
  }
  result_tags.population = tonumber(tags.population)
  result_tags.name = SANITIZE.safe_string(tags.name)
  result_tags.website = SANITIZE.safe_string(tags.website)
  result_tags.wikidata = SANITIZE.safe_string(tags.wikidata)
  result_tags.wikipedia = SANITIZE.safe_string(tags.wikipedia)

  return result_tags, {}
end

return result_tags_places
