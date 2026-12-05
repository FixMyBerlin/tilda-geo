describe('way_sign_support', function()
  local way_sign_support = require('topics.trafficSigns.helper.way_sign_support')

  it('counts every tag of the way that states a sign', function()
    local support = way_sign_support({ highway = 'residential', maxspeed = '30', ['source:maxspeed'] = 'sign' })
    assert.are.equal(support['274-30'], 2)
    assert.are.equal(support['274-50'], 1)
  end)

  it('reads the access value of a supplementary sign on any access key', function()
    assert.are.equal(way_sign_support({ motor_vehicle = 'destination' })['1020-30'], 1)
    assert.are.equal(way_sign_support({ access = 'destination' })['1020-30'], 1)
  end)

  it('reads a bicycle road', function()
    local support = way_sign_support({ bicycle_road = 'yes', bicycle = 'designated', highway = 'residential' })
    assert.are.equal(support['244.1'], 2)
  end)

  it('has no support for a way without such tags', function()
    assert.are.same(way_sign_support({ highway = 'residential', name = 'Kirchgasse' }), {})
  end)
end)
