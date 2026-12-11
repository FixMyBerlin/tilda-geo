local extract_public_tags = require('topics.helper.extract_public_tags')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- The topic's only result builder, so its sanitizers live here (see sanitize_tags.lua).
local SANITIZE = {
  -- shared
  access = SANITIZE_TAGS.access,
  safe_string = SANITIZE_TAGS.safe_string,

  -- entrances
  wheelchair = SANITIZE_TAGS.allowlist({
    key = 'wheelchair',
    allowed = { 'yes', 'limited', 'no', 'designated' },
  }),
}

---@param tags OsmTags
---@param category 'public_transport'|'building'
---@return OsmTags result_tags
---@return OsmTags rejected raw values for `SANITIZED_VALUE`
local function result_tags(tags, category)
  local rejected = {}
  local result_tags = {
    category = category,
    entrance = SANITIZE.safe_string(tags.entrance),
    ref = SANITIZE.safe_string(tags.ref),
    name = SANITIZE.safe_string(tags.name),
    wheelchair = SANITIZE.wheelchair(tags, rejected),
    access = SANITIZE.access(tags, rejected),
  }
  return extract_public_tags(result_tags), rejected
end

return result_tags
