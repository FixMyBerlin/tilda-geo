describe('trafficSigns nodes', function()
  require('topics.helper.osm2pgsql')

  local inserted = {}
  osm2pgsql.define_table = function(definition)
    inserted[definition.name] = {}
    return {
      insert = function(_, row)
        table.insert(inserted[definition.name], row)
      end,
    }
  end

  local nodes = require('topics.trafficSigns.nodes')
  local SIGN_NODE_IDS = require('topics.trafficSigns.helper.sign_node_ids')

  -- Runs the node processing and returns the inserted rows keyed by their `id`.
  local function run(id, tags)
    inserted.trafficSigns = {}
    nodes({
      type = 'node',
      id = id,
      tags = tags,
      as_point = function() return 'point' end,
    })
    local rows = {}
    for _, row in ipairs(inserted.trafficSigns) do
      rows[row.id] = row
    end
    return rows
  end

  it('registers a sign without a direction tag for the way pass', function()
    local rows = run(1001, { traffic_sign = 'DE:240' })
    assert.is_true(SIGN_NODE_IDS.contains(1001))
    assert.is_nil(rows['node/1001/1'].tags.direction)
    assert.is_nil(rows['node/1001/1'].tags.direction_source)
  end)

  it('registers a sign on both directions without a direction tag for the way pass', function()
    local rows = run(1002, { ['traffic_sign:forward'] = 'DE:240', ['traffic_sign:backward'] = 'DE:241' })
    assert.is_true(SIGN_NODE_IDS.contains(1002))
    assert.is_nil(rows['node/1002/1'].tags.direction_source)
    assert.is_nil(rows['node/1002/2'].tags.direction_source)
  end)

  it('registers a sign whose direction tag is neither degrees nor a compass value', function()
    local rows = run(1003, { traffic_sign = 'DE:240', direction = 'sideways' })
    assert.is_true(SIGN_NODE_IDS.contains(1003))
    assert.is_nil(rows['node/1003/1'].tags.direction)
    assert.is_nil(rows['node/1003/1'].tags.direction_source)
  end)

  it('reads only plain decimal degrees as a degree direction', function()
    local hex = run(1012, { traffic_sign = 'DE:240', direction = '0x5A' })
    assert.is_nil(hex['node/1012/1'].tags.direction)
    local exponent = run(1013, { traffic_sign = 'DE:240', direction = '1e400' })
    assert.is_nil(exponent['node/1013/1'].tags.direction)
    local decimal = run(1014, { traffic_sign = 'DE:240', direction = '-90.5' })
    assert.are.equal(decimal['node/1014/1'].tags.direction_source, 'tag_degrees')
  end)

  it('keeps a degree direction and still registers the sign', function()
    local rows = run(1004, { traffic_sign = 'DE:240', direction = '350' })
    assert.is_true(SIGN_NODE_IDS.contains(1004))
    assert.are.equal(rows['node/1004/1'].tags.direction, 350)
    assert.are.equal(rows['node/1004/1'].tags.direction_source, 'tag_degrees')
  end)

  it('maps a compass direction in any case to degrees', function()
    local rows = run(1005, { traffic_sign = 'DE:240', direction = 'ne' })
    assert.is_true(SIGN_NODE_IDS.contains(1005))
    assert.are.equal(rows['node/1005/1'].tags.direction, 45)
    assert.are.equal(rows['node/1005/1'].tags.direction_source, 'tag_cardinal')
  end)

  it('takes the direction from traffic_sign:direction and leaves the raw tags untouched', function()
    local tags = { traffic_sign = 'DE:240', ['traffic_sign:direction'] = '90' }
    local rows = run(1006, tags)
    assert.are.equal(rows['node/1006/1'].tags.direction, 90)
    assert.are.equal(rows['node/1006/1'].tags.direction_source, 'tag_degrees')
    assert.is_nil(tags.direction)
  end)

  it('prefers the direction tag over traffic_sign:direction', function()
    local rows = run(1007, { traffic_sign = 'DE:240', direction = '90', ['traffic_sign:direction'] = '180' })
    assert.are.equal(rows['node/1007/1'].tags.direction, 90)
  end)

  it('gives the backward row the opposite direction', function()
    local rows = run(1008, {
      ['traffic_sign:forward'] = 'DE:240',
      ['traffic_sign:backward'] = 'DE:241',
      direction = '90',
    })
    assert.are.equal(rows['node/1008/1'].tags.direction, 90)
    assert.are.equal(rows['node/1008/2'].tags.direction, 270)
  end)

  it('turns the backward row by 180 and normalises it to 0-359', function()
    local rows = run(1009, { ['traffic_sign:both'] = 'DE:240', direction = '350' })
    assert.are.equal(rows['node/1009/1'].tags.direction, 350)
    assert.are.equal(rows['node/1009/2'].tags.direction, 170)
  end)

  it('turns the direction of a backward-only sign by 180', function()
    local rows = run(1010, { ['traffic_sign:backward'] = 'DE:241', direction = '90' })
    assert.is_nil(rows['node/1010/1'])
    assert.are.equal(rows['node/1010/2'].tags.direction, 270)
  end)

  it('writes nothing for a node without traffic sign tags and does not register it', function()
    local rows = run(1011, { highway = 'crossing' })
    assert.are.same(rows, {})
    assert.is_false(SIGN_NODE_IDS.contains(1011))
  end)

  it('writes the slot of each row', function()
    local rows = run(1012, { ['traffic_sign:forward'] = 'DE:240', ['traffic_sign:backward'] = 'DE:241' })
    assert.are.equal(rows['node/1012/1'].slot, 'forward')
    assert.are.equal(rows['node/1012/2'].slot, 'backward')
  end)

  it('writes the forward slot for a sign without a slot tag', function()
    local rows = run(1013, { traffic_sign = 'DE:240' })
    assert.are.equal(rows['node/1013/1'].slot, 'forward')
  end)

end)
