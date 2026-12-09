describe('transform_cycleway_both_postfix', function()
  local log = require('topics.helper.log')
  local transform_cycleway_both_postfix = require('topics.roads_bikelanes.helper.transform_tags.transform_cycleway_both_postfix')

  it('converts cycleway=no to cycleway:both=no when no side-specific tags exist', function()
    local tags = { cycleway = 'no' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags['cycleway:both'], 'no')
    assert.are.same(tags.cycleway, nil)
  end)

  it('does not convert when cycleway:both already exists', function()
    local tags = { cycleway = 'no', ['cycleway:both'] = 'lane' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags.cycleway, 'no')
    assert.are.same(tags['cycleway:both'], 'lane')
  end)

  it('does not convert when cycleway:left already exists', function()
    local tags = { cycleway = 'no', ['cycleway:left'] = 'lane' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags.cycleway, 'no')
    assert.are.same(tags['cycleway:left'], 'lane')
  end)

  it('does not convert when cycleway:right already exists', function()
    local tags = { cycleway = 'no', ['cycleway:right'] = 'lane' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags.cycleway, 'no')
    assert.are.same(tags['cycleway:right'], 'lane')
  end)

  it('does not convert when cycleway is not no', function()
    local tags = { cycleway = 'lane' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags.cycleway, 'lane')
    assert.are.same(tags['cycleway:both'], nil)
  end)

  it('does not convert when cycleway does not exist', function()
    local tags = { highway = 'residential' }
    transform_cycleway_both_postfix(tags)

    assert.are.same(tags.cycleway, nil)
    assert.are.same(tags['cycleway:both'], nil)
  end)
end)
