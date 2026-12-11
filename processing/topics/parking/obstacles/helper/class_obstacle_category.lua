local log = require('topics.helper.log')

---@meta
---@class ObstacleCategory
local class_obstacle_category = {}
class_obstacle_category.__index = class_obstacle_category

---@param args {
--- id: string,
--- buffer_radius: fun(tags: table):(number|nil), -- Radius in meters for adding a buffer or 0.
--- tags: fun(tags: table, rejected: table|nil):(table), -- Tags which have to be sanitized in the category; unknown values go to `rejected`.
--- tags_cc: table, -- Tags which will be prefixed with 'osm_' and copied as is.
--- conditions: fun(tags: table): (boolean),
--- }
function class_obstacle_category.new(args)
  ---@class ObstacleCategory
  local self = setmetatable({}, class_obstacle_category)
  self.id = args.id

  self._buffer_radius = args.buffer_radius -- use category:get_buffer_radius(tags)

  self._tags = args.tags -- use category:get_tags(tags)
  self.tags_cc = args.tags_cc
  self._conditions = args.conditions -- use category:is_active(tags)

  return self
end

---@param tags OsmTags
---@return boolean
function class_obstacle_category:is_active(tags)
  return self._conditions(tags)
end

---@param tags OsmTags
---@return number|nil
function class_obstacle_category:get_buffer_radius(tags)
  return self._buffer_radius(tags)
end

---@param rejected OsmTags|nil
---@return table
function class_obstacle_category:get_tags(tags, rejected)
  return self._tags(tags, rejected)
end

return class_obstacle_category
