local load_merged_pseudo_tags = require('topics.roads_bikelanes.pseudo_tags.load_merged_pseudo_tags')
local apply_pseudo_tags = require('topics.roads_bikelanes.pseudo_tags.apply_pseudo_tags')

-- Loaded before osm2pgsql empties the tables, so the published data stays when the file is missing.
local pseudo_tags = load_merged_pseudo_tags()

local function prepare_pseudo_tags_roads_bikelanes(object_tags, object_id)
  apply_pseudo_tags(object_tags, object_id, pseudo_tags)
end

return prepare_pseudo_tags_roads_bikelanes
