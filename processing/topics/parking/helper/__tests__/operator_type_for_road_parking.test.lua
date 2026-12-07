describe('operator_type_for_road_parking', function()
  require('topics.helper.osm2pgsql')
  local OPERATOR_TYPE = require('topics.parking.helper.operator_type_for_road_parking')

  it('uses the default when `operator:type` is missing', function()
    local result = OPERATOR_TYPE.operator_type_for_area({}, 'way', 1, 'private')
    assert.are.same({ value = 'private', source = 'default_fallback', confidence = 'medium' }, result)
  end)

  it('publishes no value, not the default, for an unknown `operator:type`', function()
    local rejected = {}
    local result = OPERATOR_TYPE.operator_type_for_area({ ['operator:type'] = 'aliens' }, 'way', 1, 'private', rejected)
    assert.is_nil(result.value)
    assert.are.equal('tag', result.source)
    assert.are.equal('high', result.confidence)
    assert.are.same({ ['operator:type'] = 'aliens' }, rejected)
  end)

  it('falls back to the parent for an unknown own `operator:type`', function()
    local result = OPERATOR_TYPE.operator_type_for_road_parking({ ['operator:type'] = 'aliens' }, { ['operator:type'] = 'public' }, 'private')
    assert.are.equal('public', result.value)
    assert.are.equal('parent_highway_tag', result.source)
  end)
end)
