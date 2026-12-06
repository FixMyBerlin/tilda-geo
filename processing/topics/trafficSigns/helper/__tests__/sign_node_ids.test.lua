describe('trafficSigns sign_node_ids', function()
  local SIGN_NODE_IDS = require('topics.trafficSigns.helper.sign_node_ids')

  it('contains a node after it was added', function()
    SIGN_NODE_IDS.add(2001)
    assert.is_true(SIGN_NODE_IDS.contains(2001))
  end)

  it('does not contain a node that was never added', function()
    assert.is_false(SIGN_NODE_IDS.contains(2002))
  end)
end)
