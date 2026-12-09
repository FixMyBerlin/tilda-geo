describe('surface_tags', function()
  require('topics.helper.osm2pgsql')
  local SURFACE_TAGS = require('topics.parking.helper.surface_tags')

  it('publishes a known surface', function()
    assert.are.same({ value = 'asphalt', confidence = 'high', source = 'tag' }, SURFACE_TAGS.surface_tags({ surface = 'asphalt' }))
  end)

  it('keeps confidence and source for a rejected surface and records it', function()
    local rejected = {}
    local result = SURFACE_TAGS.surface_tags({ surface = 'lava' }, rejected)
    assert.is_nil(result.value)
    assert.are.equal('high', result.confidence)
    assert.are.equal('tag_transformed', result.source)
    assert.are.same({ surface = 'lava' }, rejected)
  end)

  it('publishes nothing for an ignored surface', function()
    local rejected = {}
    assert.are.same({}, SURFACE_TAGS.surface_tags({ surface = 'ice' }, rejected))
    assert.are.same({}, rejected)
  end)

  it('falls back to the parent surface when the own one is rejected', function()
    local result = SURFACE_TAGS.surface_tags_with_parent({ surface = 'lava' }, { surface = 'asphalt' })
    assert.are.equal('asphalt', result.value)
    assert.are.equal('parent_highway_tag', result.source)
  end)
end)
