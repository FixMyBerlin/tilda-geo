local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- All sanitizers of the bikeroute result tags: shared ones first, then the bikeroute allowlists.
local SANITIZE = {
  -- shared
  safe_string = SANITIZE_TAGS.safe_string,

  -- bikeroutes
  network = SANITIZE_TAGS.allowlist({
    key = 'network',
    allowed = { 'lcn', 'rcn', 'ncn', 'icn' },
  }),
  cycle_highway = SANITIZE_TAGS.allowlist({
    key = 'cycle_highway',
    allowed = { 'yes' },
  }),
  roundtrip = SANITIZE_TAGS.allowlist({
    key = 'roundtrip',
    allowed = { 'yes', 'no' },
  }),
  network_type = SANITIZE_TAGS.allowlist({
    key = 'network:type',
    allowed = { 'node_network', 'basic_network' },
  }),
}

---@param object {tags: OsmTags}
---@return OsmTags result_tags
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags_bikeroutes(object)
  local tags = object.tags
  local rejected = {}
  local result_tags = {
    distance = tonumber(tags.distance),
    network = SANITIZE.network(tags, rejected),
    cycle_highway = SANITIZE.cycle_highway(tags, rejected),
    roundtrip = SANITIZE.roundtrip(tags, rejected),
    network_type = SANITIZE.network_type(tags, rejected),
    cycle_network_key = SANITIZE.safe_string(tags.cycle_network),
    symbol_description = SANITIZE.safe_string(tags.symbol),
    route_description = SANITIZE.safe_string(tags.description or tags['description:de']),
    name = SANITIZE.safe_string(tags.name),
    ref = SANITIZE.safe_string(tags.ref),
    operator = SANITIZE.safe_string(tags.operator),
    website = SANITIZE.safe_string(tags.website),
    wikipedia = SANITIZE.safe_string(tags.wikipedia),
  }

  -- TODO: Check how this is used in TS; We split for `;` in TS but maybe this `/` was by design…
  if tags.colour ~= nil then
    result_tags.colours = string.gsub(tags.colour, ';', '/')
  end

  return result_tags, rejected
end

return result_tags_bikeroutes
