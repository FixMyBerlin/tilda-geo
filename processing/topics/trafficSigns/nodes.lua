local metadata = require('topics.helper.metadata')
local default_id = require('topics.helper.default_id')
local LOG_ERROR = require('topics.trafficSigns.trafficSigns_errors')
local SIGN_NODE_IDS = require('topics.trafficSigns.helper.sign_node_ids')
local exit_processing_nodes = require('topics.trafficSigns.helper.exit_processing_nodes')
local split_directions = require('topics.trafficSigns.helper.split_directions')
local cardinal_direction_to_degree = require('topics.trafficSigns.helper.cardinal_direction_to_degree')
local result_tags = require('topics.trafficSigns.helper.result_tags')

local db_table = osm2pgsql.define_table({
  name = 'trafficSigns',
  ids = { type = 'any', id_column = 'osm_id', type_column = 'osm_type' },
  columns = {
    { column = 'id', type = 'text', not_null = true },
    { column = 'slot', type = 'text', not_null = true },
    { column = 'tags', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'point' },
    { column = 'minzoom', type = 'integer', not_null = true },
  },
  indexes = {
    { column = { 'minzoom', 'geom' }, method = 'gist' },
    { column = 'id', method = 'btree', unique = true },
  },
})

---@param object table
local function nodes(object)
  if exit_processing_nodes(object) then
    return
  end
  SIGN_NODE_IDS.add(object.id)

  local tags = object.tags
  local direction_tag = tags.direction or tags['traffic_sign:direction']
  local direction = nil
  local direction_source = nil
  if direction_tag ~= nil then
    -- Plain decimal degrees only; `tonumber` would also read hex (`0x5A`) and exponents (`1e400`).
    direction = direction_tag:match('^%s*%-?%d+%.?%d*%s*$') and tonumber(direction_tag) or nil
    if direction ~= nil then
      direction_source = 'tag_degrees'
    else
      direction = cardinal_direction_to_degree(direction_tag)
      if direction ~= nil then
        direction_source = 'tag_cardinal'
      end
    end
  end

  local point_geom = object:as_point()
  -- The replaced tags are the same for both directions, so they are logged once per node.
  local sanitized_logged = false
  for i, traffic_sign in pairs(split_directions(tags, direction_tag)) do
    -- split_directions lists the forward sign first.
    local slot = i == 1 and 'forward' or 'backward'
    local row_direction = nil
    if direction ~= nil then
      row_direction = (direction + traffic_sign.offset) % 360
    end
    local cleaned_tags, replaced_tags = result_tags(tags, traffic_sign, row_direction, direction_source)
    if not sanitized_logged and replaced_tags and next(replaced_tags) ~= nil then
      LOG_ERROR.SANITIZED_VALUE(object, point_geom, replaced_tags, 'trafficSigns_node')
      sanitized_logged = true
    end
    if cleaned_tags.traffic_sign == nil then
      goto continue
    end
    db_table:insert({
      tags = cleaned_tags,
      meta = metadata(object),
      geom = point_geom,
      minzoom = 0,
      id = default_id(object) .. '/' .. i,
      slot = slot,
    })
    ::continue::
  end
end

return nodes
