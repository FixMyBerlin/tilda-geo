local has_mapillary_coverage = require('topics.roads_bikelanes.bikelanes.helper.has_mapillary_coverage')

---@alias TodoPriority fun(object_tags: OsmTags, result_tags: table): string

---@class Todo
---@field id string
---@field desc string
---@field todoTableOnly boolean true is hidden from the Inspector; false is visible in the Inspector and the Campaign-Dropdown
---@field priority TodoPriority
---@field conditions fun(object_tags: OsmTags, result_tags: table): any
---@overload fun(object_tags: OsmTags, result_tags: table|nil): { id: string, priority: string, todoTableOnly: boolean }|nil
local Todo = {}
Todo.__index = Todo

---@param args { id: string, desc: string, todoTableOnly: boolean, priority: TodoPriority, conditions: fun(object_tags: OsmTags, result_tags: table): any }
---@return Todo
local function new(args)
  local self = setmetatable({}, Todo)
  self.id = args.id
  self.desc = args.desc
  self.todoTableOnly = args.todoTableOnly
  self.priority = args.priority
  self.conditions = args.conditions
  return self
end

function Todo:__call(object_tags, result_tags)
  if self.conditions(object_tags, result_tags) then
    return {
      id = self.id,
      priority = self.priority(object_tags, result_tags),
      todoTableOnly = self.todoTableOnly,
    }
  else
    return nil
  end
end

---@type TodoPriority
local function priority_by_mapillary(object_tags, _)
  if has_mapillary_coverage(object_tags) then return '1' end
  return '2'
end

---@type TodoPriority
local function priority_1(_, _) return '1' end

-- The todo limited to ways with Mapillary coverage, as `<id>__mapillary`. It is never shown in the Inspector.
---@param todo Todo
---@param priority TodoPriority|nil default '1'
---@return Todo
local function mapillary_variant(todo, priority)
  return new({
    id = todo.id .. '__mapillary',
    desc = todo.desc,
    todoTableOnly = true,
    priority = priority or priority_1,
    conditions = function(object_tags, result_tags)
      return has_mapillary_coverage(object_tags) and todo(object_tags, result_tags)
    end,
  })
end

return {
  new = new,
  priority_by_mapillary = priority_by_mapillary,
  mapillary_variant = mapillary_variant,
}
