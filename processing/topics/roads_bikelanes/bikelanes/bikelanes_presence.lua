local highway_classes = require('topics.helper.highway_classes')
local SET = require('topics.helper.sets')

local SIDES = { 'left', 'self', 'right' }

local NO_INFRASTRUCTURE_ON_SIDES_EXPECTED = SET.set({
  'residential',
  'road',
  'living_street',
  'service',
  'pedestrian',
})

local NO_INFRASTRUCTURE_ON_SELF_ASSUMED = SET.set({
  'unclassified',
  'primary', 'primary_link',
  'tertiary', 'tertiary_link',
  'secondary', 'secondary_link',
})

---@param object_tags OsmTags
---@param cycleways table
---@return table|nil
local function bikelanes_presence(object_tags, cycleways)
  if highway_classes.sidepath_highway_classes[object_tags.highway] then
    return nil
  end
  if highway_classes.trunk_motorway_classes[object_tags.highway] then
    return nil
  end

  local presence = {}
  for _, cycleway in ipairs(cycleways) do
    local side = cycleway._side
    presence[side] = presence[side] or cycleway.category
  end

  if NO_INFRASTRUCTURE_ON_SIDES_EXPECTED[object_tags.highway] or presence.self then
    for _, side in ipairs(SIDES) do presence[side] = presence[side] or 'not_expected' end
  end

  if presence.right or presence.left then
    presence.self = presence.self or 'not_expected'
  end

  if NO_INFRASTRUCTURE_ON_SELF_ASSUMED[object_tags.highway] then
    presence.self = presence.self or 'not_expected'

    if (
        (presence.left and presence.left ~= 'data_no') or
        (presence.right and presence.right ~= 'data_no')
      ) then
      presence.left = presence.left or 'assumed_no'
      presence.right = presence.right or 'assumed_no'
    end
  end

  -- On a oneway road the side against the traffic, left in the direction of travel, needs no infrastructure.
  -- Roundabouts are `oneway=yes` after `normalize_oneway_tags`.
  if object_tags['oneway:bicycle'] ~= 'no' then
    if object_tags.oneway == 'yes' then
      presence.left = presence.left or 'not_expected'
    elseif object_tags.oneway == '-1' then
      presence.right = presence.right or 'not_expected'
    end
  end

  for _, side in ipairs(SIDES) do presence[side] = presence[side] or 'missing' end

  return {
    bikelane_left = presence.left,
    bikelane_self = presence.self,
    bikelane_right = presence.right,
  }
end

return bikelanes_presence
