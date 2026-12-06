-- Ids of every node that carries traffic sign tags. Filled in the node pass, read in the way pass.
local sign_node_ids = {}

local SIGN_NODE_IDS = {
  ---@param node_id integer
  add = function(node_id)
    sign_node_ids[node_id] = true
  end,
  ---@param node_id integer
  ---@return boolean
  contains = function(node_id)
    return sign_node_ids[node_id] == true
  end,
}

return SIGN_NODE_IDS
