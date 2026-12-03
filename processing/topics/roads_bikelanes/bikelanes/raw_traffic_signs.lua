-- Raw `traffic_sign*` values of the `malformed_traffic_sign` todos.
-- Internal only: the MapRoulette tag fix reads them from `_todos_lines_traffic_sign_raw`
-- (`app/src/server/maproulette/tagFixes.server.ts`).
-- They are unsanitized, so they must never go into a published table.

local TRAFFIC_SIGN_KEYS = require('topics.helper.traffic_sign_keys')
local roads_bikelanes_tables = require('topics.roads_bikelanes.roads_bikelanes_tables')

local todo_traffic_sign_raw_table = roads_bikelanes_tables.todo_traffic_sign_raw_table

---@param tags OsmTags untransformed tags of the way, before any tag transform
---@return table<string, string>|nil
local function read(tags)
  local result = nil
  for _, key in ipairs(TRAFFIC_SIGN_KEYS) do
    if tags[key] ~= nil then
      result = result or {}
      result[key] = tags[key]
    end
  end
  return result
end

-- Only for the way itself: a side lane reads its sign from a prefixed key
-- like `cycleway:left:traffic_sign`, which the tag fix cannot set reliably.
---@param cycleway table result of `extract_bikelanes`
---@param raw_tags table<string, string>|nil from `read`
local function insert(cycleway, raw_tags)
  if not raw_tags or not cycleway._todo_list.malformed_traffic_sign then return end
  if cycleway._side ~= 'self' then return end

  todo_traffic_sign_raw_table:insert({ id = cycleway._id, tags = raw_tags })
end

return {
  read = read,
  insert = insert,
}
