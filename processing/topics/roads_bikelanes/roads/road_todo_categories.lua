local is_adjoining_of_vs_csv = require('topics.roads_bikelanes.pseudo_tags_sidepath.is_adjoining_of_vs_csv')
local is_unusual_width = require('topics.roads_bikelanes.helper.is_unusual_width')
local TODO = require('topics.roads_bikelanes.helper.todo')

-- === Deprecated cycleway tagging ===
-- Also on the sides: `cycleway:right=shared` gives no bikelane either (`needs_clarification` skips it as handled here)
local SHARED_KEYS = { 'cycleway', 'cycleway:both', 'cycleway:left', 'cycleway:right' }

local deprecated_cycleway_shared = TODO.new({
  id = 'deprecated_cycleway_shared',
  desc = 'The tagging `cycleway=shared` (also `cycleway:both|left|right=shared`) is deprecated and should be replaced or removed.',
  todoTableOnly = false,
  priority = TODO.priority_by_mapillary,
  conditions = function(object_tags, _)
    for _, key in ipairs(SHARED_KEYS) do
      if object_tags[key] == 'shared' then return true end
    end
    return false
  end,
})

-- === Width ===
local unusual_width = TODO.new({
  id = 'unusual_width',
  desc = 'Width that we cannot read or that is unusually high. Fix `width`, or confirm it with `check_date=*` or `check_date:width=*`.',
  todoTableOnly = true,
  priority = TODO.priority_by_mapillary,
  -- One todo per way: skip it when the self row in `bikelanes` has it already. A self row can read
  -- another value (`cycleway:width`, `width:lanes`), so a self row alone is not enough.
  conditions = function(object_tags, result_tags)
    return not result_tags._self_bikelane_has_unusual_width and is_unusual_width(object_tags, result_tags)
  end,
})

-- === Adjoining road ===
local adjoining_of_vs_csv = TODO.new({
  id = 'adjoining_of_vs_csv',
  desc = 'OSM is_sidepath:of and the sidepath CSV name different road classes. Published adjoining_road follows is_sidepath:of.',
  todoTableOnly = true,
  priority = function(_, _) return '2' end,
  conditions = is_adjoining_of_vs_csv,
})

local road_todo_categories = {
  deprecated_cycleway_shared,
  unusual_width,
  adjoining_of_vs_csv,
}

return road_todo_categories
