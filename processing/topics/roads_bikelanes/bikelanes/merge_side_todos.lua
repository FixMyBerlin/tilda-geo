local bikelane_todo_categories = require('topics.roads_bikelanes.bikelanes.bikelane_todo_categories')
local to_markdown_list = require('topics.helper.to_markdown_list')

-- Position and visibility of each todo id, so the merged list keeps the order of the categories.
local todo_order = {}
local todo_table_only = {}
for index, todo in ipairs(bikelane_todo_categories) do
  todo_order[todo.id] = index
  todo_table_only[todo.id] = todo.todoTableOnly
end

---@class MergedSideTodos
---@field todo_list table<string, string> todo id → priority (`prio1` is the most urgent)
---@field todos string|nil Markdown list of the todos the Inspector shows
---@field category string category of the sides with todos, `;`-joined when they differ

-- One `todos_lines` row per OSM way: a MapRoulette task and a campaign count are per way,
-- so the todos of all sides (self, left, right, sidewalks) go into one row.
---@param cycleways table[] results of `extract_bikelanes`
---@return MergedSideTodos|nil
local function merge_side_todos(cycleways)
  local todo_list = {}
  local categories = {}
  local seen_categories = {}

  for _, cycleway in ipairs(cycleways) do
    if cycleway._infrastructureExists and next(cycleway._todo_list) ~= nil then
      for todo_id, priority in pairs(cycleway._todo_list) do
        if todo_list[todo_id] == nil or priority < todo_list[todo_id] then
          todo_list[todo_id] = priority
        end
      end
      if not seen_categories[cycleway.category] then
        seen_categories[cycleway.category] = true
        table.insert(categories, cycleway.category)
      end
    end
  end

  if next(todo_list) == nil then return nil end

  local sorted = {}
  for todo_id, priority in pairs(todo_list) do
    table.insert(sorted, { id = todo_id, priority = priority, todoTableOnly = todo_table_only[todo_id] })
  end
  table.sort(sorted, function(a, b) return todo_order[a.id] < todo_order[b.id] end)

  return {
    todo_list = todo_list,
    todos = to_markdown_list(sorted),
    category = table.concat(categories, ';'),
  }
end

return merge_side_todos
