
-- Mutate `cycleway=opposite` to the oneway-schema.
-- Docs: https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway%3Dopposite
-- This doesn't handle opposite tagging on nested tags.
---@param dest_tags OsmTags The input table of OSM tags to mutate in-place
local function transform_cycleway_opposite_schema(dest_tags)
  if dest_tags.oneway ~= 'yes' and dest_tags.oneway ~= '-1' then
    return
  end

  if dest_tags.cycleway == 'opposite' then
    dest_tags['cycleway'] = 'no'
    dest_tags['oneway:bicycle'] = 'no'
    return
  end

  local opposite_values = { opposite_lane = 'lane', opposite_track = 'track' }
  local value = opposite_values[dest_tags.cycleway]
  if value then
    -- The contraflow lane is on the left in the direction of travel: the left side of the way
    -- on `oneway=yes` (riding against the way), the right side on `oneway=-1` (riding with it).
    local side, other_side, direction = 'left', 'right', '-1'
    if dest_tags.oneway == '-1' then
      side, other_side, direction = 'right', 'left', 'yes'
    end
    local oneway_key = 'cycleway:' .. side .. ':oneway'

    dest_tags['cycleway'] = nil
    dest_tags['cycleway:' .. other_side] = 'no'
    dest_tags['cycleway:' .. side] = value
    -- Explicit, because on a oneway road both sides follow the road unless tagged otherwise.
    dest_tags[oneway_key] = dest_tags[oneway_key] or direction
    dest_tags['oneway:bicycle'] = 'no'
  end
end

return transform_cycleway_opposite_schema
