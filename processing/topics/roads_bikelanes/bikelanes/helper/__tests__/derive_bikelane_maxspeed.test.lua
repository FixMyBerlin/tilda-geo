describe('derive_bikelane_maxspeed', function()
  local derive_bikelane_maxspeed = require('topics.roads_bikelanes.bikelanes.helper.derive_bikelane_maxspeed')
  local road = { highway = 'secondary', maxspeed = '50' }
  local category = {}

  it('gives a lane on the side the speed of the road beside it', function()
    local result = derive_bikelane_maxspeed(road, { _side = 'right', highway = 'cycleway' }, category)
    assert.are.same({ parent_maxspeed = 50 }, result)
  end)

  it('gives a path nothing', function()
    local path = { highway = 'cycleway', maxspeed = '30' }
    local result = derive_bikelane_maxspeed(path, { _side = 'self', highway = 'cycleway' }, category)
    assert.are.same({}, result)
  end)
end)
