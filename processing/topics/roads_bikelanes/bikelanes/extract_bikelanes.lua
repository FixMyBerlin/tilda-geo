local TIME_UTILS = require('topics.helper.time_utils')
local bikelane_categories = require('topics.roads_bikelanes.bikelanes.bikelane_categories')
local TRANSFORMATIONS = require('topics.roads_bikelanes.bikelanes.transformations')
local merge_table = require('topics.helper.merge_table')
local road_width = require('topics.helper.road_width')
local bikelane_todo_categories = require('topics.roads_bikelanes.bikelanes.bikelane_todo_categories')
local collect_todos = require('topics.helper.collect_todos')
local derive_oneway = require('topics.roads_bikelanes.bikelanes.derive_oneway')
local LINE_DIRECTION = require('topics.roads_bikelanes.helper.line_direction')
local DIRECTION_SIDE = require('topics.helper.direction_side')
local derive_traffic_signs = require('topics.helper.derive_traffic_signs')
local to_markdown_list = require('topics.helper.to_markdown_list')
local to_todo_tags = require('topics.helper.to_todo_tags')
local parse_width = require('topics.helper.parse_width')
local SANITIZE = require('topics.roads_bikelanes.helper.sanitize_road_tags')
local DESC = require('topics.helper.tilda_description')
local derive_traffic_mode = require('topics.roads_bikelanes.bikelanes.helper.derive_traffic_mode')
local derive_bikelane_surface = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_surface')
local derive_bikelane_smoothness = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_smoothness')
local SURFACE_TAGS = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_surface_tags')
local derive_bikelane_maxspeed = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_maxspeed')
local adjoining_context = require('topics.roads_bikelanes.pseudo_tags_sidepath.adjoining_context')
local HIGHWAYS = require('topics.helper.highway_classes')

local footway_transformation = TRANSFORMATIONS.new({
  highway = 'footway',
  prefix = 'sidewalk',
  filter = function(tags)
    -- `sidewalk:<side>=no|separate` unnests to `sidewalk`
    if tags.sidewalk == 'no' or tags.sidewalk == 'separate' then return false end
    -- Only sidewalks with bicycle access or any traffic sign are categorized.
    -- The categories check which access or sign they need (e.g. DE:240, DE:1022-10; DE:239 alone matches none).
    local has_bicycle_access = tags.bicycle == 'yes' or tags.bicycle == 'designated'
    local has_traffic_sign = tags.traffic_sign ~= nil
      or tags['traffic_sign:forward'] ~= nil
      or tags['traffic_sign:backward'] ~= nil
    if has_bicycle_access or has_traffic_sign then return true end
    return false
  end,
  direction_reference = 'parent',
})
local cycleway_transformation = TRANSFORMATIONS.new({
  highway = 'cycleway',
  prefix = 'cycleway',
  direction_reference = 'self',
})

local transformations = { cycleway_transformation, footway_transformation }

local categorize_bikelane = bikelane_categories.categorize_bikelane

---@param object_tags OsmTags
---@param way_id string `default_id` of the way, the prefix of the row ids
---@return OsmTags[]
local function bikelanes(object_tags, way_id)
  ---@type OsmTags[]
  local result_bikelanes = {}

  ---@type TransformedObject[]
  local transformed_objects = TRANSFORMATIONS.get_transformed_objects(object_tags, transformations)

  -- Categorize all sides first: the oneway fallback of a track on the road reads the other side.
  local categories = {}
  local side_has_cycling = { left = false, right = false }
  for index, transformed_tags in ipairs(transformed_objects) do
    transformed_tags._length = object_tags._length
    local category = categorize_bikelane(transformed_tags)
    categories[index] = category
    if category ~= nil and side_has_cycling[transformed_tags._side] ~= nil
      and (category.infrastructureExists or category.id == 'separate_geometry') then
      side_has_cycling[transformed_tags._side] = true
    end
  end

  for index, transformed_tags in ipairs(transformed_objects) do
    local category = categories[index]
    if category ~= nil then
      local result_tags = {
        _side = transformed_tags._side,
        _infrastructureExists = category.infrastructureExists,
        _implicitOneWayConfidence = category.implicitOneWayConfidence,
        _age_in_days = TIME_UTILS.age_in_days(object_tags._timestamp),
        category = category.id,
        _category = category,
      }

      if category.infrastructureExists then
        -- Unknown OSM values the sanitizers rejected, for the bikelanes writer to log.
        local rejected = {}
        merge_table(result_tags, {
          _id = way_id,
          prefix = transformed_tags._prefix,
          -- The side's own lifecycle wins, else it gets the lifecycle of its road
          lifecycle = SANITIZE.lifecycle(transformed_tags, rejected) or SANITIZE.lifecycle(object_tags, rejected),
          width = parse_width(transformed_tags.width),
          width_source = SANITIZE.safe_string(transformed_tags['source:width']),
          width_effective = parse_width(transformed_tags['width:effective']),
          oneway = derive_oneway(transformed_tags, category, {
            other_side_has_cycling = side_has_cycling[DIRECTION_SIDE.opposite_side(transformed_tags._side)],
          }),
          bridge = SANITIZE.bridge(object_tags, rejected),
          tunnel = SANITIZE.tunnel(object_tags, rejected),
          surface_color = SANITIZE.surface_color(transformed_tags, rejected),
          separation_left = SANITIZE.separation.left(transformed_tags, rejected),
          separation_right = SANITIZE.separation.right(transformed_tags, rejected),
          buffer_left = SANITIZE.buffer.left(transformed_tags),
          buffer_right = SANITIZE.buffer.right(transformed_tags),
          marking_left = SANITIZE.marking.left(transformed_tags, rejected),
          marking_right = SANITIZE.marking.right(transformed_tags, rejected),
          mapillary = SANITIZE.mapillary_ids({
            transformed_tags.mapillary,
            transformed_tags['source:mapillary'],
            object_tags.mapillary,
          }, 'mapillary', rejected),
          mapillary_forward = SANITIZE.mapillary_ids({
            transformed_tags['mapillary:forward'],
            transformed_tags['source:mapillary:forward'],
          }, 'mapillary:forward', rejected),
          mapillary_backward = SANITIZE.mapillary_ids({
            transformed_tags['mapillary:backward'],
            transformed_tags['source:mapillary:backward'],
          }, 'mapillary:backward', rejected),
          mapillary_traffic_sign = SANITIZE.mapillary_ids({
            transformed_tags['traffic_sign:mapillary'],
            transformed_tags['source:traffic_sign:mapillary'],
            transformed_tags['source:traffic_sign:forward:mapillary'],
            transformed_tags['source:traffic_sign:backward:mapillary'],
            object_tags['source:traffic_sign:mapillary'],
            object_tags['source:traffic_sign:forward:mapillary'],
            object_tags['source:traffic_sign:backward:mapillary'],
          }, 'traffic_sign:mapillary', rejected),
        })

        merge_table(result_tags, derive_traffic_mode(transformed_tags, object_tags, category, rejected))
        merge_table(result_tags, derive_traffic_signs(transformed_tags))
        local surface_tags = SURFACE_TAGS.derive(transformed_tags, category)
        merge_table(result_tags, derive_bikelane_surface(surface_tags, category))
        merge_table(result_tags, derive_bikelane_smoothness(surface_tags, category))
        result_tags.surface_source = SURFACE_TAGS.source(surface_tags, result_tags.surface_source)
        -- The line points in the riding direction.
        local line_reversed = LINE_DIRECTION.bikelane_reversed(transformed_tags)
        result_tags._line_reversed = line_reversed
        local surface_hints = SURFACE_TAGS.hints(transformed_tags, category, result_tags.surface_source)
        if line_reversed and transformed_tags._side == 'self' then
          surface_hints = DESC.swap_side_tokens(surface_hints)
        end
        result_tags.description = DESC.build(transformed_tags, surface_hints)
        if transformed_tags._side ~= 'self' then
          result_tags._id = way_id .. '/' .. transformed_tags._prefix .. '/' .. transformed_tags._side
          result_tags.parent_road = transformed_tags.parent_road
          -- Recommended sideways offset in meters, signed relative to the published line
          -- (+ left / - right of its direction). The geometry itself stays on the road
          -- centerline; this value is exported as the `offset` attribute and consumed purely
          -- visually by the map style (`line-offset`). See topic-doc chapter `versetzte-geometrien`.
          -- In right-hand traffic the lane usually lies to the right of its line (negative),
          -- with the carriageway on its left.
          local sign = LINE_DIRECTION.lane_left_of_line(transformed_tags) and 1 or -1
          result_tags.offset = sign * road_width(object_tags) / 2
        elseif HIGHWAYS.path_classes[transformed_tags.highway]
          or HIGHWAYS.sidepath_highway_classes[transformed_tags.highway] then
          merge_table(
            result_tags,
            adjoining_context.derive_adjoining_context(object_tags, transformed_tags)
          )
        end
        merge_table(result_tags, derive_bikelane_maxspeed(object_tags, transformed_tags, category))

        result_tags._replaced_tags = rejected

        local todos = collect_todos(bikelane_todo_categories, transformed_tags, result_tags)
        result_tags._todo_list = to_todo_tags(todos)
        result_tags.todos = to_markdown_list(todos)
      end

      table.insert(result_bikelanes, result_tags)
    end
  end

  return result_bikelanes
end

return bikelanes
