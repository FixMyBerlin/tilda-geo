describe('maxspeed_from_type', function()
  local maxspeed_from_type = require('topics.roads_bikelanes.maxspeed.maxspeed_from_type')

  local function assert_type(expected_maxspeed, expected_source, tags)
    local maxspeed, source, confidence = maxspeed_from_type(tags)
    assert.are.equal(expected_maxspeed, maxspeed)
    assert.are.equal(expected_source, source)
    assert.are.equal('medium', confidence)
  end

  local function assert_no_match(tags)
    local maxspeed, source, confidence = maxspeed_from_type(tags)
    assert.is_nil(maxspeed)
    assert.is_nil(source)
    assert.is_nil(confidence)
  end

  it('maps urban and rural on every key', function()
    for _, key in ipairs({ 'maxspeed', 'maxspeed:type', 'zone:maxspeed', 'source:maxspeed' }) do
      assert_type(50, 'urban_rural', { [key] = 'DE:urban' })
      assert_type(100, 'urban_rural', { [key] = 'DE:rural' })
    end
  end)

  it('maps the spellings of zones', function()
    assert_type(30, 'zone', { ['maxspeed:type'] = 'DE:zone30' })
    assert_type(30, 'zone', { ['maxspeed:type'] = 'DE:zone:30' })
    assert_type(30, 'zone', { ['source:maxspeed'] = 'DE:zone:30' })
    assert_type(30, 'zone', { ['zone:maxspeed'] = 'DE:30' })
    assert_type(30, 'zone', { ['zone:maxspeed'] = 'DE:zone30' })
    assert_type(30, 'zone', { ['zone:maxspeed'] = '30' })
    assert_type(30, 'zone', { maxspeed = 'DE:zone:30' })
    assert_type(50, 'zone', { ['maxspeed:type'] = 'DE:zone50' })
    assert_type(20, 'zone', { ['zone:maxspeed'] = 'DE:20' })
    assert_type(10, 'zone', { ['maxspeed:type'] = 'DE:zone10' })
  end)

  it('maps bicycle roads and zones', function()
    assert_type(30, 'zone', { ['source:maxspeed'] = 'DE:bicycle_road' })
    assert_type(30, 'zone', { ['source:maxspeed'] = 'DE:bicycle_zone' })
    assert_type(30, 'zone', { ['maxspeed:type'] = 'DE:bicycle_road' })
  end)

  it('maps walking speed', function()
    assert_type(7, 'zone', { ['maxspeed:type'] = 'DE:living_street' })
    assert_type(7, 'zone', { ['source:maxspeed'] = 'DE:living_street' })
    assert_type(7, 'zone', { maxspeed = 'DE:walk' })
  end)

  it('ignores values without a speed', function()
    assert_no_match({ ['maxspeed:type'] = 'sign' })
    assert_no_match({ ['source:maxspeed'] = 'DE:motorway' })
    assert_no_match({ ['source:maxspeed'] = 'DE:zone' })
    assert_no_match({ ['zone:maxspeed'] = 'no' })
    assert_no_match({ highway = 'residential' })
  end)

  describe('precedence', function()
    it('a later key wins: maxspeed < maxspeed:type < zone:maxspeed < source:maxspeed', function()
      assert_type(30, 'zone', { maxspeed = 'DE:urban', ['maxspeed:type'] = 'DE:zone30' })
      assert_type(20, 'zone', { ['maxspeed:type'] = 'DE:zone30', ['zone:maxspeed'] = 'DE:20' })
      assert_type(10, 'zone', { ['zone:maxspeed'] = 'DE:20', ['source:maxspeed'] = 'DE:zone:10' })
    end)

    it('an unknown value does not override a match of an earlier key', function()
      assert_type(30, 'zone', { ['maxspeed:type'] = 'DE:zone30', ['zone:maxspeed'] = 'no', ['source:maxspeed'] = 'sign' })
    end)
  end)
end)
