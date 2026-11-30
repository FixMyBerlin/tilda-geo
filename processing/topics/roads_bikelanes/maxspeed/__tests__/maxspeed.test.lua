describe('maxspeed', function()
  local maxspeed = require('topics.roads_bikelanes.maxspeed.maxspeed')

  local function assert_maxspeed(expected_maxspeed, expected_source, tags)
    local result = maxspeed(tags)
    assert.are.equal(expected_maxspeed, result.maxspeed)
    assert.are.equal(expected_source, result.maxspeed_source)
  end

  it('reads the maxspeed tag first', function()
    assert_maxspeed(30, 'maxspeed_tag', { highway = 'residential', maxspeed = '30', bicycle_road = 'yes' })
    assert_maxspeed(10, 'maxspeed_tag', { highway = 'pedestrian', maxspeed = '10' })
  end)

  it('counts maxspeed=walk as 7 km/h', function()
    assert_maxspeed(7, 'maxspeed_tag', { highway = 'service', maxspeed = 'walk' })
  end)

  it('takes the statutory limit from maxspeed:type with its own source', function()
    assert_maxspeed(50, 'urban_rural', { highway = 'residential', ['maxspeed:type'] = 'DE:urban' })
    assert.are.equal('medium', maxspeed({ highway = 'residential', ['maxspeed:type'] = 'DE:urban' }).maxspeed_confidence)
    assert_maxspeed(50, 'urban_rural', { highway = 'residential', maxspeed = 'DE:urban' })
    assert_maxspeed(100, 'urban_rural', { highway = 'tertiary', ['source:maxspeed'] = 'DE:rural' })
    assert_maxspeed(30, 'zone', { highway = 'residential', ['zone:maxspeed'] = 'DE:30' })
  end)

  it('infers 30 km/h on a bicycle road without maxspeed tags', function()
    assert_maxspeed(30, 'inferred_from_bicycle_road', { highway = 'residential', bicycle_road = 'yes' })
    assert_maxspeed(30, 'inferred_from_bicycle_road', { highway = 'unclassified', traffic_sign = 'DE:244.1' })
    assert_maxspeed(nil, nil, { highway = 'residential', cyclestreet = 'yes' })
  end)

  it('infers walking speed from the highway class', function()
    assert_maxspeed(7, 'inferred_from_highway', { highway = 'living_street' })
    assert_maxspeed(7, 'inferred_from_highway', { highway = 'pedestrian' })
  end)

  it('stays empty without any hint', function()
    assert_maxspeed(nil, nil, { highway = 'residential' })
    assert_maxspeed(nil, nil, { highway = 'motorway', maxspeed = 'none' })
  end)
end)
