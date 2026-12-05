local metadata = require('topics.helper.metadata')
local road_width = require('topics.helper.road_width')
local way_sign_support = require('topics.trafficSigns.helper.way_sign_support')
local SIGN_NODE_IDS = require('topics.trafficSigns.helper.sign_node_ids')
local sign_slots = require('topics.trafficSigns.helper.sign_slots')
local zone_signals = require('topics.trafficSigns.helper.zone_signals')
local ZONE_SIGNS = require('topics.trafficSigns.helper.zone_signs')

-- Highway values not listed here get the class 'other' (platforms, steps, construction, ...).
local road_classes = {
  motorway = 'road', motorway_link = 'road', trunk = 'road', trunk_link = 'road',
  primary = 'road', primary_link = 'road', secondary = 'road', secondary_link = 'road',
  tertiary = 'road', tertiary_link = 'road', unclassified = 'road', residential = 'road',
  living_street = 'road', pedestrian = 'road', road = 'road',
  service = 'service', track = 'service',
  cycleway = 'path', footway = 'path', path = 'path', bridleway = 'path',
}

local highways_table = osm2pgsql.define_table({
  name = '_trafficSigns_highways',
  ids = { type = 'way', id_column = 'way_id', create_index = 'always' },
  columns = {
    { column = 'class', type = 'text', not_null = true },
    { column = 'highway', type = 'text', not_null = true },
    { column = 'oneway', type = 'text', not_null = true },
    { column = 'oneway_explicit', type = 'boolean', not_null = true },
    { column = 'sign_forward', type = 'text' },
    { column = 'sign_backward', type = 'text' },
    { column = 'sign_forward_is_zone', type = 'boolean', not_null = true },
    { column = 'sign_backward_is_zone', type = 'boolean', not_null = true },
    { column = 'sign_malformed', type = 'boolean', not_null = true },
    { column = 'zone_speed', type = 'text' },
    { column = 'zone_speed_source', type = 'text' },
    -- The plain `maxspeed` as a whole number, and whether a sign along the road states it. A way with
    -- either that does not fit a zone is no gap of it.
    { column = 'speed_limit', type = 'int' },
    { column = 'speed_by_sign', type = 'boolean', not_null = true },
    { column = 'zone_bicycle', type = 'boolean', not_null = true },
    { column = 'zone_living', type = 'boolean', not_null = true },
    { column = 'zone_pedestrian', type = 'boolean', not_null = true },
    { column = 'zone_parking', type = 'text' },
    -- Carriageway width in meters: the `width` tag or the default of the highway class.
    { column = 'width', type = 'real', not_null = true },
    -- Roads only: the signs their tags state, see `way_sign_support`. Picks the road of a sign beside it.
    { column = 'sign_support', type = 'jsonb' },
    { column = 'meta', type = 'jsonb' },
    { column = 'geom', type = 'linestring', projection = 5243, not_null = true },
  },
})

local node_way_table = osm2pgsql.define_table({
  name = '_trafficSigns_node_way',
  ids = { type = 'way', id_column = 'way_id' },
  columns = {
    { column = 'node_id', type = 'bigint', not_null = true },
    { column = 'idx', type = 'int', not_null = true },
    { column = 'is_terminal_node', type = 'boolean', not_null = true },
    { column = 'is_sign_node', type = 'boolean', not_null = true },
    { column = 'class', type = 'text', not_null = true },
  },
  indexes = {
    { column = 'node_id', method = 'btree' },
  },
})

---@param tags table
---@return 'yes'|'-1'|'no'
local function way_oneway(tags)
  if tags.oneway == 'yes' or tags.oneway == 'true' or tags.oneway == '1' then return 'yes' end
  if tags.oneway == '-1' or tags.oneway == 'reverse' then return '-1' end
  if tags.oneway == nil and (tags.junction == 'roundabout' or tags.highway == 'motorway') then return 'yes' end
  return 'no'
end

---@param object table
local function highways(object)
  local tags = object.tags
  if tags.highway == nil or tags.area == 'yes' then return end
  local class = road_classes[tags.highway] or 'other'

  local oneway = way_oneway(tags)
  local slots = sign_slots(tags, oneway)
  local zones = zone_signals(tags, slots)

  -- Roads form the network that intersections and zone areas are computed on, so all of them are
  -- kept with every node. Other ways matter when they carry a sign or when a sign node sits on them.
  local is_road = class == 'road'
  if not is_road and slots.forward == nil and slots.backward == nil then
    local has_sign_node = false
    for _, node_id in ipairs(object.nodes) do
      if SIGN_NODE_IDS.contains(node_id) then
        has_sign_node = true
        break
      end
    end
    if not has_sign_node then return end
  end

  local sign_support = nil
  if is_road then
    sign_support = way_sign_support(tags)
    if next(sign_support) == nil then sign_support = nil end
  end

  highways_table:insert({
    class = class,
    highway = tags.highway,
    oneway = oneway,
    oneway_explicit = tags.oneway ~= nil,
    sign_forward = slots.forward,
    sign_backward = slots.backward,
    sign_forward_is_zone = ZONE_SIGNS.first_is_zone(slots.forward),
    sign_backward_is_zone = ZONE_SIGNS.first_is_zone(slots.backward),
    sign_malformed = slots.malformed,
    zone_speed = zones.speed,
    zone_speed_source = zones.speed_source,
    speed_limit = zones.speed_limit,
    speed_by_sign = zones.speed_by_sign,
    zone_bicycle = zones.bicycle,
    zone_living = zones.living,
    zone_pedestrian = zones.pedestrian,
    zone_parking = zones.parking,
    width = road_width(tags),
    sign_support = sign_support,
    meta = metadata(object),
    geom = object:as_linestring(),
  })

  local node_count = #object.nodes
  for idx, node_id in ipairs(object.nodes) do
    local is_terminal_node = idx == 1 or idx == node_count
    local is_sign_node = SIGN_NODE_IDS.contains(node_id)
    if is_road or is_terminal_node or is_sign_node then
      node_way_table:insert({
        node_id = node_id,
        idx = idx,
        is_terminal_node = is_terminal_node,
        is_sign_node = is_sign_node,
        class = class,
      })
    end
  end
end

return highways
