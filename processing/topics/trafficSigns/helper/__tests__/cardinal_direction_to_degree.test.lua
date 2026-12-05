describe('cardinal_direction_to_degree', function()
  local cardinal_direction_to_degree = require('topics.trafficSigns.helper.cardinal_direction_to_degree')

  local abbreviations = {
    { 'N', 0 }, { 'NNE', 22 }, { 'NE', 45 }, { 'ENE', 67 },
    { 'E', 90 }, { 'ESE', 112 }, { 'SE', 135 }, { 'SSE', 157 },
    { 'S', 180 }, { 'SSW', 202 }, { 'SW', 225 }, { 'WSW', 247 },
    { 'W', 270 }, { 'WNW', 292 }, { 'NW', 315 }, { 'NNW', 337 },
  }

  it('maps every compass abbreviation', function()
    for _, pair in ipairs(abbreviations) do
      assert.are.equal(cardinal_direction_to_degree(pair[1]), pair[2])
    end
  end)

  it('maps every compass abbreviation in lowercase', function()
    for _, pair in ipairs(abbreviations) do
      assert.are.equal(cardinal_direction_to_degree(pair[1]:lower()), pair[2])
    end
  end)

  it('maps mixed case abbreviations', function()
    assert.are.equal(cardinal_direction_to_degree('Ne'), 45)
    assert.are.equal(cardinal_direction_to_degree('sW'), 225)
  end)

  it('maps the full names of the main directions in any case', function()
    assert.are.equal(cardinal_direction_to_degree('north'), 0)
    assert.are.equal(cardinal_direction_to_degree('East'), 90)
    assert.are.equal(cardinal_direction_to_degree('SOUTH'), 180)
    assert.are.equal(cardinal_direction_to_degree('west'), 270)
  end)

  it('returns nil for values that are not a compass direction', function()
    assert.is_nil(cardinal_direction_to_degree('sideways'))
    assert.is_nil(cardinal_direction_to_degree(''))
    assert.is_nil(cardinal_direction_to_degree('90'))
  end)
end)
