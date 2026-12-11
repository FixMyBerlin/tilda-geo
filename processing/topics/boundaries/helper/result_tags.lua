local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- Shared sanitizers of this result builder.
local SANITIZE = { safe_string = SANITIZE_TAGS.safe_string }

local function result_tags_boundaries(tags)
  local admin_level = tonumber(tags.admin_level)
  local result_tags = {
    admin_level = admin_level,
    population = tonumber(tags.population),
    population_date = SANITIZE.safe_string(tags['population:date']),
    name = SANITIZE.safe_string(tags.name),
    name_prefix = SANITIZE.safe_string(tags['name:prefix']),
    wikidata = SANITIZE.safe_string(tags.wikidata),
    wikipedia = SANITIZE.safe_string(tags.wikipedia),
    regionalschluessel = SANITIZE.safe_string(tags['de:regionalschluessel']),
  }

  if admin_level == 8 then
    result_tags.category_municipality = 'Gemeinde'
  end
  if admin_level == 6 then
    result_tags.category_district = 'Landkreis'
    if tags.place == 'city' or tags['name:prefix'] == 'Kreisfreie Stadt' then
      result_tags.category_municipality = 'Kreisfreie Stadt'
      result_tags.category_district = 'Kreisfreie Stadt'
    end
  end
  if admin_level == 4 and tags.place == 'city' then
    result_tags.category_municipality = 'Stadtstaat'
    result_tags.category_district = 'Stadtstaat'
  end

  return result_tags, {}
end

return result_tags_boundaries
