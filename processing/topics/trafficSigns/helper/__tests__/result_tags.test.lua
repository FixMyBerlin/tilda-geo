describe('trafficSigns result_tags', function()
  local result_tags = require('topics.trafficSigns.helper.result_tags')

  it('takes direction and direction_source from the arguments', function()
    local cleaned_tags = result_tags({ traffic_sign = 'DE:240' }, { traffic_sign = 'DE:240', offset = 0 }, 90, 'tag_degrees')
    assert.are.equal(cleaned_tags.direction, 90)
    assert.are.equal(cleaned_tags.direction_source, 'tag_degrees')
  end)

  it('leaves direction and direction_source out when no direction resolved', function()
    local cleaned_tags = result_tags({ traffic_sign = 'DE:240' }, { traffic_sign = 'DE:240', offset = 0 }, nil, nil)
    assert.is_nil(cleaned_tags.direction)
    assert.is_nil(cleaned_tags.direction_source)
  end)

  it('keeps the offset for the orientation step', function()
    local cleaned_tags = result_tags({ traffic_sign = 'DE:240' }, { traffic_sign = 'DE:240', offset = 180 }, 270, 'tag_degrees')
    assert.are.equal(cleaned_tags.offset, 180)
  end)

  it('uses the traffic sign of the slot over the raw traffic_sign tag', function()
    local cleaned_tags = result_tags(
      { traffic_sign = 'DE:240', ['traffic_sign:backward'] = 'DE:242' },
      { traffic_sign = 'DE:242', offset = 180 },
      90,
      nil
    )
    assert.are.equal(cleaned_tags.traffic_sign, 'DE:242')
  end)

  it('writes no raw OSM direction or slot tags', function()
    local cleaned_tags = result_tags(
      { traffic_sign = 'DE:240', direction = 'north', ['traffic_sign:direction'] = '270' },
      { traffic_sign = 'DE:240', offset = 0 },
      0,
      'tag_cardinal'
    )
    assert.is_nil(cleaned_tags.osm_direction)
    assert.is_nil(cleaned_tags['osm_traffic_sign:direction'])
  end)

  it('sanitizes the traffic sign value', function()
    local cleaned_tags = result_tags({ traffic_sign = '242' }, { traffic_sign = '242', offset = 0 }, nil, nil)
    assert.are.equal(cleaned_tags.traffic_sign, 'DE:242')
  end)
end)
