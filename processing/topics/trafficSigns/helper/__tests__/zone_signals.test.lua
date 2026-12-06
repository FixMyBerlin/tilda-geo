describe('zone_signals', function()
  local zone_signals = require('topics.trafficSigns.helper.zone_signals')
  local NO_SIGNS = { forward = nil, backward = nil }

  -- speed

  it('reads the speed from maxspeed:type', function()
    assert.are.equal(zone_signals({ ['maxspeed:type'] = 'DE:zone30' }, NO_SIGNS).speed, '30')
    assert.are.equal(zone_signals({ ['maxspeed:type'] = 'DE:zone20' }, NO_SIGNS).speed, '20')
    assert.are.equal(zone_signals({ ['maxspeed:type'] = 'DE:zone10' }, NO_SIGNS).speed, '10')
  end)

  it('reads the speed from zone:maxspeed', function()
    assert.are.equal(zone_signals({ ['zone:maxspeed'] = 'DE:30' }, NO_SIGNS).speed, '30')
    assert.are.equal(zone_signals({ ['zone:maxspeed'] = 'DE:20' }, NO_SIGNS).speed, '20')
    assert.are.equal(zone_signals({ ['zone:maxspeed'] = '10' }, NO_SIGNS).speed, '10')
  end)

  it('reads the speed from source:maxspeed', function()
    assert.are.equal(zone_signals({ ['source:maxspeed'] = 'DE:zone:30' }, NO_SIGNS).speed, '30')
    assert.are.equal(zone_signals({ ['source:maxspeed'] = 'DE:zone20' }, NO_SIGNS).speed, '20')
  end)

  it('prefers maxspeed:type over zone:maxspeed and source:maxspeed', function()
    local zones = zone_signals({
      ['maxspeed:type'] = 'DE:zone20',
      ['zone:maxspeed'] = 'DE:30',
      ['source:maxspeed'] = 'DE:zone:10',
    }, NO_SIGNS)
    assert.are.equal(zones.speed, '20')
  end)

  it('reads 30 from the sign 274.1 without a speed tag', function()
    local zones = zone_signals({}, { forward = 'DE:274.1', backward = nil })
    assert.are.equal(zones.speed, '30')
  end)

  it('reads 20 from the sign 274.1-20 and 274.1[20]', function()
    assert.are.equal(zone_signals({}, { forward = 'DE:274.1-20', backward = nil }).speed, '20')
    assert.are.equal(zone_signals({}, { forward = 'DE:274.1[20]', backward = nil }).speed, '20')
  end)

  it('reads the speed from a sign on the backward slot', function()
    local zones = zone_signals({}, { forward = nil, backward = 'DE:274.1-20' })
    assert.are.equal(zones.speed, '20')
  end)

  it('reads 10 from the sign 274.1-10 and 274.1[10]', function()
    assert.are.equal(zone_signals({}, { forward = 'DE:274.1-10', backward = nil }).speed, '10')
    assert.are.equal(zone_signals({}, { forward = nil, backward = 'DE:274.1[10]' }).speed, '10')
  end)

  it('reads 30 from a sign 274.1 with a speed that is no zone speed', function()
    assert.are.equal(zone_signals({}, { forward = 'DE:274.1[47]', backward = nil }).speed, '30')
  end)

  it('prefers a speed tag over the sign 274.1', function()
    local zones = zone_signals({ ['zone:maxspeed'] = 'DE:10' }, { forward = 'DE:274.1', backward = nil })
    assert.are.equal(zones.speed, '10')
  end)

  it('has no speed without a speed tag or sign 274.1', function()
    local zones = zone_signals({ ['source:maxspeed'] = 'DE:bicycle_zone' }, NO_SIGNS)
    assert.is_nil(zones.speed)
  end)

  -- bicycle

  it('marks a bicycle zone from source:maxspeed', function()
    local zones = zone_signals({ ['source:maxspeed'] = 'DE:bicycle_zone' }, NO_SIGNS)
    assert.are.equal(zones.bicycle, true)
  end)

  it('marks a bicycle zone from the sign 244.3 on either slot', function()
    assert.are.equal(zone_signals({}, { forward = 'DE:244.3', backward = nil }).bicycle, true)
    assert.are.equal(zone_signals({}, { forward = nil, backward = 'DE:244.3' }).bicycle, true)
  end)

  it('is not a bicycle zone without the tag or the sign', function()
    assert.are.equal(zone_signals({ highway = 'residential' }, NO_SIGNS).bicycle, false)
  end)

  -- living street

  it('marks a living street from highway=living_street', function()
    local zones = zone_signals({ highway = 'living_street' }, NO_SIGNS)
    assert.are.equal(zones.living, true)
  end)

  it('marks a living street from the sign 325.1', function()
    local zones = zone_signals({ highway = 'residential' }, { forward = 'DE:325.1', backward = 'DE:325.1' })
    assert.are.equal(zones.living, true)
  end)

  it('is not a living street without the highway class or the sign', function()
    assert.are.equal(zone_signals({ highway = 'residential' }, NO_SIGNS).living, false)
  end)

  -- pedestrian zone

  it('marks a pedestrian zone from highway=pedestrian', function()
    local zones = zone_signals({ highway = 'pedestrian' }, NO_SIGNS)
    assert.are.equal(zones.pedestrian, true)
  end)

  it('marks a pedestrian zone from the sign 242.1', function()
    local zones = zone_signals({ highway = 'residential' }, { forward = 'DE:242.1', backward = nil })
    assert.are.equal(zones.pedestrian, true)
  end)

  it('is not a pedestrian zone without the highway class or the sign', function()
    assert.are.equal(zone_signals({ highway = 'residential' }, NO_SIGNS).pedestrian, false)
  end)

  -- parking

  it('reads zone:parking from the tag', function()
    local zones = zone_signals({ ['zone:parking'] = 'residents' }, NO_SIGNS)
    assert.are.equal(zones.parking, 'residents')
  end)

  it('marks parking from the sign 290.1 or 314.1 as yes', function()
    assert.are.equal(zone_signals({}, { forward = 'DE:290.1', backward = nil }).parking, 'yes')
    assert.are.equal(zone_signals({}, { forward = nil, backward = 'DE:314.1' }).parking, 'yes')
  end)

  it('prefers the zone:parking tag over the parking sign', function()
    local zones = zone_signals({ ['zone:parking'] = 'residents' }, { forward = 'DE:290.1', backward = nil })
    assert.are.equal(zones.parking, 'residents')
  end)

  it('reads zone:parking=no and none as no parking zone', function()
    assert.is_nil(zone_signals({ ['zone:parking'] = 'no' }, NO_SIGNS).parking)
    assert.is_nil(zone_signals({ ['zone:parking'] = 'none' }, NO_SIGNS).parking)
    assert.are.equal(zone_signals({ ['zone:parking'] = 'no' }, { forward = 'DE:290.1', backward = nil }).parking, 'yes')
  end)

  it('sanitizes the zone:parking name', function()
    assert.are.equal(zone_signals({ ['zone:parking'] = ' <b>Zone 12/3</b> ' }, NO_SIGNS).parking, '(b)Zone 12-3(-b)')
    assert.are.equal(#zone_signals({ ['zone:parking'] = string.rep('A', 100) }, NO_SIGNS).parking, 64)
    assert.is_nil(zone_signals({ ['zone:parking'] = '   ' }, NO_SIGNS).parking)
  end)

  it('has no parking without the tag or the sign', function()
    assert.is_nil(zone_signals({}, NO_SIGNS).parking)
  end)

  -- overlapping classes

  it('keeps bicycle and pedestrian zone together on one way', function()
    local zones = zone_signals({
      highway = 'pedestrian',
      ['source:maxspeed'] = 'DE:bicycle_zone',
    }, { forward = 'DE:244.3', backward = nil })
    assert.are.same(zones, {
      speed = nil,
      speed_by_sign = false,
      bicycle = true,
      living = false,
      pedestrian = true,
      parking = nil,
    })
  end)

  it('keeps a living street with a speed sign and a parking sign', function()
    local zones = zone_signals(
      { highway = 'living_street' },
      { forward = 'DE:325.1;DE:274.1', backward = 'DE:290.1' }
    )
    assert.are.same(zones, {
      speed = '30',
      speed_source = 'tag',
      speed_by_sign = false,
      bicycle = false,
      living = true,
      pedestrian = false,
      parking = 'yes',
    })
  end)

  it('combines signs from both slots into one zone set', function()
    local zones = zone_signals({}, { forward = 'DE:244.3', backward = 'DE:325.1' })
    assert.are.equal(zones.bicycle, true)
    assert.are.equal(zones.living, true)
    assert.are.equal(zones.pedestrian, false)
  end)

  -- assumed speed from the plain maxspeed tag

  it('assumes 30, 20 or 10 from maxspeed on a residential-type way', function()
    local residential = zone_signals({ highway = 'residential', maxspeed = '30' }, NO_SIGNS)
    assert.are.equal(residential.speed, '30')
    assert.are.equal(residential.speed_source, 'maxspeed')
    assert.are.equal(zone_signals({ highway = 'living_street', maxspeed = '20' }, NO_SIGNS).speed, '20')
    assert.are.equal(zone_signals({ highway = 'unclassified', maxspeed = '10' }, NO_SIGNS).speed, '10')
  end)

  it('reads the assumed speed from a numeric maxspeed with a decimal point', function()
    assert.are.equal(zone_signals({ highway = 'residential', maxspeed = '30.0' }, NO_SIGNS).speed, '30')
  end)

  it('does not assume a speed from maxspeed on other highway classes', function()
    local zones = zone_signals({ highway = 'tertiary', maxspeed = '30' }, NO_SIGNS)
    assert.is_nil(zones.speed)
    assert.is_nil(zones.speed_source)
  end)

  it('does not assume a speed from maxspeed values other than 30, 20 or 10', function()
    assert.is_nil(zone_signals({ highway = 'residential', maxspeed = '50' }, NO_SIGNS).speed)
    assert.is_nil(zone_signals({ highway = 'residential', maxspeed = '30 mph' }, NO_SIGNS).speed)
    assert.is_nil(zone_signals({ highway = 'residential', maxspeed = 'none' }, NO_SIGNS).speed)
  end)

  it('does not assume a speed from maxspeed:forward or maxspeed:backward', function()
    local zones = zone_signals(
      { highway = 'residential', ['maxspeed:forward'] = '30', ['maxspeed:backward'] = '30' },
      NO_SIGNS
    )
    assert.is_nil(zones.speed)
  end)

  it('marks a speed from a zone tag or the sign 274.1 as tag, not as assumed', function()
    local tagged = zone_signals({ highway = 'residential', maxspeed = '30', ['zone:maxspeed'] = 'DE:20' }, NO_SIGNS)
    assert.are.equal(tagged.speed, '20')
    assert.are.equal(tagged.speed_source, 'tag')
    local signed = zone_signals({ highway = 'residential', maxspeed = '30' }, { forward = 'DE:274.1', backward = nil })
    assert.are.equal(signed.speed, '30')
    assert.are.equal(signed.speed_source, 'tag')
  end)

  -- aliases

  it('reads the bare sign 325 as living street and 242 as pedestrian zone', function()
    assert.is_true(zone_signals({ highway = 'residential' }, { forward = 'DE:325', backward = nil }).living)
    assert.is_true(zone_signals({ highway = 'residential' }, { forward = nil, backward = 'DE:242' }).pedestrian)
  end)

  it('does not read the end signs 325.2 and 242.2 as a living street or pedestrian zone', function()
    local living_end = zone_signals({ highway = 'residential' }, { forward = 'DE:325.2', backward = nil })
    assert.is_false(living_end.living)
    local pedestrian_end = zone_signals({ highway = 'residential' }, { forward = 'DE:242.2', backward = nil })
    assert.is_false(pedestrian_end.pedestrian)
  end)

end)
