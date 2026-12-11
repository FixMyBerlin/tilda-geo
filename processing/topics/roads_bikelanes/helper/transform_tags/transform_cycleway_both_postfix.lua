
-- Mutate `cycleway=no` to `cycleway:both=no` for consistent transformation handling.
-- For other cycleway-tags our transformation works fine but for `no` in combination with `bicycle_road=yes` it exited the processing too early.
---@param dest_tags OsmTags The input table of OSM tags to mutate in-place
local function transform_cycleway_both_postfix(dest_tags)
  -- Check if we have cycleway=no but no side-specific cycleway tags
  if dest_tags.cycleway == 'no' and not dest_tags['cycleway:both'] and not dest_tags['cycleway:left'] and not dest_tags['cycleway:right'] then
    -- Convert to cycleway:both=no for consistent transformation handling
    dest_tags['cycleway:both'] = 'no'
    dest_tags.cycleway = nil
  end
end

return transform_cycleway_both_postfix
