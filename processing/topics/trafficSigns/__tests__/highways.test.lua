describe('trafficSigns highways', function()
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

  local highways = require('topics.trafficSigns.highways')
  local SIGN_NODE_IDS = require('topics.trafficSigns.helper.sign_node_ids')

  -- Runs the way processing and returns the inserted way rows and node-way rows.
  local function run(tags, nodes)
    inserted._trafficSigns_highways = {}
    inserted._trafficSigns_node_way = {}
    highways({
      type = 'way',
      id = 1,
      tags = tags,
      nodes = nodes,
      as_linestring = function() return 'line' end,
    })
    return inserted._trafficSigns_highways, inserted._trafficSigns_node_way
  end

  it('reads the spellings of oneway', function()
    local expected = { yes = 'yes', ['true'] = 'yes', ['1'] = 'yes', ['-1'] = '-1', reverse = '-1', no = 'no' }
    for value, oneway in pairs(expected) do
      local ways = run({ highway = 'residential', oneway = value }, { 4101, 4102 })
      assert.are.equal(ways[1].oneway, oneway)
    end
  end)

  it('keeps every node of a road and flags its sign nodes', function()
    SIGN_NODE_IDS.add(4002)
    local ways, node_ways = run({ highway = 'residential' }, { 4001, 4002, 4003 })
    assert.are.equal(#ways, 1)
    assert.are.equal(ways[1].class, 'road')
    assert.are.same(node_ways, {
      { node_id = 4001, idx = 1, is_terminal_node = true, is_sign_node = false, class = 'road' },
      { node_id = 4002, idx = 2, is_terminal_node = false, is_sign_node = true, class = 'road' },
      { node_id = 4003, idx = 3, is_terminal_node = true, is_sign_node = false, class = 'road' },
    })
  end)

  it('drops a service way without a sign slot or sign node', function()
    local ways, node_ways = run({ highway = 'service' }, { 5001, 5002, 5003 })
    assert.are.same(ways, {})
    assert.are.same(node_ways, {})
  end)

  it('keeps only the end nodes and the sign node of a path that carries a sign node', function()
    SIGN_NODE_IDS.add(6002)
    local ways, node_ways = run({ highway = 'footway' }, { 6001, 6002, 6003, 6004 })
    assert.are.equal(#ways, 1)
    assert.are.equal(ways[1].class, 'path')
    assert.are.same(
      {
        node_ways[1].node_id,
        node_ways[2].node_id,
        node_ways[3].node_id,
      },
      { 6001, 6002, 6004 }
    )
    assert.is_true(node_ways[2].is_sign_node)
    assert.is_false(node_ways[3].is_sign_node)
  end)

  it('keeps a service way with a sign slot and stores only its end nodes', function()
    local ways, node_ways = run({ highway = 'service', ['traffic_sign:forward'] = 'DE:240' }, { 7001, 7002, 7003 })
    assert.are.equal(#ways, 1)
    assert.are.equal(ways[1].sign_forward, 'DE:240')
    assert.are.same(
      {
        node_ways[1].node_id,
        node_ways[2].node_id,
      },
      { 7001, 7003 }
    )
  end)

  it('keeps a platform with a sign node as class other and stores its end nodes and the sign node', function()
    SIGN_NODE_IDS.add(8001)
    local ways, node_ways = run({ highway = 'platform' }, { 8001, 8002, 8003 })
    assert.are.equal(#ways, 1)
    assert.are.equal(ways[1].class, 'other')
    assert.are.same(
      {
        node_ways[1].node_id,
        node_ways[2].node_id,
      },
      { 8001, 8003 }
    )
    assert.is_true(node_ways[1].is_sign_node)
  end)

  it('drops a way whose highway value is not in the road classes when it carries no sign', function()
    local ways, node_ways = run({ highway = 'steps' }, { 8101, 8102 })
    assert.are.same(ways, {})
    assert.are.same(node_ways, {})
  end)

  it('drops a way without highway tag even with a sign node', function()
    SIGN_NODE_IDS.add(8201)
    local ways, node_ways = run({ railway = 'platform' }, { 8201, 8202 })
    assert.are.same(ways, {})
    assert.are.same(node_ways, {})
  end)

  it('drops an area even with a sign node', function()
    SIGN_NODE_IDS.add(9001)
    local ways, node_ways = run({ highway = 'footway', area = 'yes' }, { 9001, 9002 })
    assert.are.same(ways, {})
    assert.are.same(node_ways, {})
  end)

  it('stores the speed of a zone tag as tag and an assumed speed as maxspeed', function()
    local ways = run({ highway = 'residential', ['zone:maxspeed'] = 'DE:20', maxspeed = '30' }, { 10001, 10002 })
    assert.are.equal(ways[1].zone_speed, '20')
    assert.are.equal(ways[1].zone_speed_source, 'tag')
    ways = run({ highway = 'residential', maxspeed = '30' }, { 10001, 10002 })
    assert.are.equal(ways[1].zone_speed, '30')
    assert.are.equal(ways[1].zone_speed_source, 'maxspeed')
    ways = run({ highway = 'tertiary', maxspeed = '30' }, { 10001, 10002 })
    assert.is_nil(ways[1].zone_speed)
    assert.is_nil(ways[1].zone_speed_source)
  end)

  it('a speed limit stated by a sign is no assumed zone', function()
    local ways = run({ highway = 'residential', maxspeed = '30', ['maxspeed:type'] = 'sign' }, { 10001, 10002 })
    assert.is_nil(ways[1].zone_speed)
    assert.are.equal(ways[1].speed_limit, 30)
    assert.is_true(ways[1].speed_by_sign)
    ways = run({ highway = 'residential', maxspeed = '30', ['source:maxspeed'] = 'sign' }, { 10001, 10002 })
    assert.is_nil(ways[1].zone_speed)
    assert.is_true(ways[1].speed_by_sign)
    ways = run({ highway = 'residential', maxspeed = '50', ['source:maxspeed'] = 'DE:urban' }, { 10001, 10002 })
    assert.are.equal(ways[1].speed_limit, 50)
    assert.is_false(ways[1].speed_by_sign)
    ways = run({ highway = 'residential', maxspeed = 'walk' }, { 10001, 10002 })
    assert.is_nil(ways[1].speed_limit)
  end)

  it('writes whether the first sign of each slot is a zone sign', function()
    local ways = run({ highway = 'residential', ['traffic_sign:forward'] = 'DE:325;DE:240', ['traffic_sign:backward'] = 'DE:240' }, { 11001, 11002 })
    assert.is_true(ways[1].sign_forward_is_zone)
    assert.is_false(ways[1].sign_backward_is_zone)
  end)

  it('reads a bare 325 or 242 as the zone sign of its class', function()
    local ways = run({ highway = 'residential', ['traffic_sign:forward'] = 'DE:325', ['traffic_sign:backward'] = 'DE:242' }, { 11101, 11102 })
    assert.is_true(ways[1].sign_forward_is_zone)
    assert.is_true(ways[1].sign_backward_is_zone)
    assert.is_true(ways[1].zone_living)
    assert.is_true(ways[1].zone_pedestrian)
  end)
end)
