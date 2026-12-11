describe('is_mtb_path', function()
  local is_mtb_path = require('topics.roads_bikelanes.bikelanes.helper.is_mtb_path')

  it('is true for any `mtb:*` tag', function()
    assert.are.equal(is_mtb_path({ ['mtb:scale'] = '1' }), true)
  end)

  it('is true for `mtb=yes`', function()
    assert.are.equal(is_mtb_path({ mtb = 'yes' }), true)
  end)

  it('is true for an unpaved surface', function()
    assert.are.equal(is_mtb_path({ surface = 'dirt' }), true)
  end)

  it('is false for a paved surface, no surface and no tags', function()
    assert.are.equal(is_mtb_path({ surface = 'asphalt' }), false)
    assert.are.equal(is_mtb_path({ highway = 'path' }), false)
    assert.are.equal(is_mtb_path({ mtb = 'no' }), false)
  end)
end)
