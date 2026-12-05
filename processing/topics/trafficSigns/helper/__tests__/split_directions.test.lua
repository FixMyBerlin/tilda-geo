describe('split_directions', function()
  local split_directions = require('topics.trafficSigns.helper.split_directions')

  it('puts a plain traffic_sign into the forward slot without a direction', function()
    local result = split_directions({ traffic_sign = 'DE:240' }, nil)
    assert.are.same(result, { { traffic_sign = 'DE:240', offset = 0 } })
  end)

  it('splits traffic_sign:forward and traffic_sign:backward with offsets 0 and 180', function()
    local result = split_directions({
      ['traffic_sign:forward'] = 'DE:240',
      ['traffic_sign:backward'] = 'DE:241',
    }, nil)
    assert.are.same(result, {
      { traffic_sign = 'DE:240', offset = 0 },
      { traffic_sign = 'DE:241', offset = 180 },
    })
  end)

  it('fills both slots from traffic_sign:both', function()
    local result = split_directions({
      traffic_sign = 'DE:240',
      ['traffic_sign:both'] = 'DE:250',
    }, nil)
    assert.are.same(result, {
      { traffic_sign = 'DE:250', offset = 0 },
      { traffic_sign = 'DE:250', offset = 180 },
    })
  end)

  it('uses the direction tag `backward` to fill only the backward slot', function()
    local result = split_directions({ traffic_sign = 'DE:240' }, 'backward')
    assert.is_nil(result[1])
    assert.are.same(result[2], { traffic_sign = 'DE:240', offset = 180 })
  end)

  it('uses the direction tag `forward` to fill only the forward slot', function()
    local result = split_directions({ traffic_sign = 'DE:240' }, 'forward')
    assert.are.same(result, { { traffic_sign = 'DE:240', offset = 0 } })
  end)

  it('uses the direction tag `both` to fill both slots', function()
    local result = split_directions({ traffic_sign = 'DE:240' }, 'both')
    assert.are.same(result, {
      { traffic_sign = 'DE:240', offset = 0 },
      { traffic_sign = 'DE:240', offset = 180 },
    })
  end)

  it('falls back to the forward slot for a degree direction', function()
    local result = split_directions({ traffic_sign = 'DE:240' }, '90')
    assert.are.same(result, { { traffic_sign = 'DE:240', offset = 0 } })
  end)
end)
