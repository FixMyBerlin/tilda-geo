describe('derive_bikelane_maxspeed', function()
  local derive_bikelane_maxspeed = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_maxspeed')
  local road = { highway = 'secondary', maxspeed = '50' }
  local category = {}

  it('gives a lane on the side the speed of the road beside it', function()
    local result = derive_bikelane_maxspeed(road, { _side = 'right', highway = 'cycleway' }, { onParentRoad = true })
    assert.are.same({ parent_maxspeed = 50 }, result)
  end)

  it('gives a track on the side the speed of the road beside it', function()
    local result = derive_bikelane_maxspeed(road, { _side = 'right', highway = 'cycleway' }, category)
    assert.are.same({ parent_maxspeed = 50 }, result)
  end)

  it('gives a lane between the motor lanes the speed of the road beside it', function()
    local result = derive_bikelane_maxspeed(road, { _side = 'self', highway = 'secondary' }, { onParentRoad = true })
    assert.are.same({ parent_maxspeed = 50 }, result)
  end)

  it('gives a lane shared with motor traffic the speed of the road as its own', function()
    local result = derive_bikelane_maxspeed(road, { _side = 'right', highway = 'cycleway' }, { sharedWithMotorTraffic = true })
    assert.are.same({ maxspeed = 50 }, result)
  end)

  it('gives a bikelane that is the road itself its own speed', function()
    local bicycle_road = { highway = 'residential', bicycle_road = 'yes' }
    local result = derive_bikelane_maxspeed(bicycle_road, { _side = 'self', highway = 'residential' }, category)
    assert.are.same({ maxspeed = 30 }, result)
  end)

  it('gives a protected lane mapped as its own cycleway nothing, it is a path', function()
    local path = { highway = 'cycleway', maxspeed = '30' }
    local result = derive_bikelane_maxspeed(path, { _side = 'self', highway = 'cycleway' }, { onParentRoad = true })
    assert.are.same({}, result)
  end)

  it('gives a path nothing', function()
    local path = { highway = 'cycleway', maxspeed = '30' }
    local result = derive_bikelane_maxspeed(path, { _side = 'self', highway = 'cycleway' }, category)
    assert.are.same({}, result)
  end)
end)
