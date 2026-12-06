-- Hint ids that `sql/60_todos.sql` writes into `todos_lines`. Listed so that `todoId.generated.const.ts` and the
-- campaign counts know them. `todoTableOnly` keeps them out of the `todos` list of `roads` and `bikelanes`.
-- There is no campaign and no MapRoulette task for them.
local todo_categories = {
  {
    id = 'trafficsign_conflict_node_vs_way',
    desc = 'A sign node and the way tag disagree in the same direction. Check on site or in street imagery which one is right and fix the node or the way tag.',
    todoTableOnly = true,
  },
}

return todo_categories
