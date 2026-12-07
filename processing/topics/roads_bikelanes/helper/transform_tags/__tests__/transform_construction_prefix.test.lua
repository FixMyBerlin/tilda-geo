describe('transform_construction_prefix', function()
  local log = require('topics.helper.log')
  local transform_construction_prefix = require('topics.roads_bikelanes.helper.transform_tags.transform_construction_prefix')

  describe('basic construction prefix transformation', function()
    it('converts construction:bicycle_road to bicycle_road with lifecycle', function()
      local tags = { ['construction:bicycle_road'] = 'yes' }
      transform_construction_prefix(tags)

      -- Check the mutated input table
      assert.are.same(tags, {
        bicycle_road = 'yes',
        lifecycle = 'construction'
      })
    end)

    it('overwrites an existing tag with the construction value', function()
      local tags = {
        ['maxspeed'] = '50',
        ['construction:maxspeed'] = '30'
      }
      transform_construction_prefix(tags)

      -- Check the mutated input table
      assert.are.same(tags, {
        maxspeed = '30',
        lifecycle = 'construction'
      })
    end)

    it('handles multiple construction tags', function()
      local tags = {
        ['construction:bicycle_road'] = 'yes',
        ['construction:highway'] = 'primary'
      }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        bicycle_road = 'yes',
        highway = 'primary',
        lifecycle = 'construction'
      })
    end)
  end)

  describe('cycleway lifecycle tag placement', function()
    it('adds cycleway:lifecycle for construction:cycleway without a side', function()
      local tags = { highway = 'residential', ['construction:cycleway'] = 'lane' }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        highway = 'residential',
        cycleway = 'lane',
        ['cycleway:lifecycle'] = 'construction'
      })
    end)

    it('adds cycleway:left:lifecycle for construction:cycleway:left', function()
      local tags = { ['construction:cycleway:left'] = 'lane' }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        ['cycleway:left'] = 'lane',
        ['cycleway:left:lifecycle'] = 'construction'
      })
    end)

    it('adds cycleway:right:lifecycle for construction:cycleway:right', function()
      local tags = { ['construction:cycleway:right'] = 'track' }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        ['cycleway:right'] = 'track',
        ['cycleway:right:lifecycle'] = 'construction'
      })
    end)

    it('adds cycleway:both:lifecycle for construction:cycleway:both', function()
      local tags = { ['construction:cycleway:both'] = 'lane' }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        ['cycleway:both'] = 'lane',
        ['cycleway:both:lifecycle'] = 'construction'
      })
    end)
  end)

  describe('sidewalk lifecycle tag placement', function()
    it('adds sidewalk:left:lifecycle for construction:sidewalk:left', function()
      local tags = { ['construction:sidewalk:left'] = 'yes' }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        ['sidewalk:left'] = 'yes',
        ['sidewalk:left:lifecycle'] = 'construction'
      })
    end)
  end)

  describe('edge cases', function()
    it('handles empty tags table', function()
      local tags = {}
      transform_construction_prefix(tags)

      assert.are.same(tags, {})
    end)

    it('leaves non-construction tags unchanged', function()
      local tags = {
        highway = 'residential',
        name = 'Test Street',
        maxspeed = '30'
      }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        highway = 'residential',
        name = 'Test Street',
        maxspeed = '30'
      })
    end)

    it('handles mixed construction and regular tags', function()
      local tags = {
        highway = 'residential',
        ['construction:bicycle_road'] = 'yes',
        name = 'Test Street',
        ['construction:cycleway:left'] = 'lane'
      }
      transform_construction_prefix(tags)

      assert.are.same(tags, {
        highway = 'residential',
        name = 'Test Street',
        bicycle_road = 'yes',
        ['cycleway:left'] = 'lane',
        lifecycle = 'construction',
        ['cycleway:left:lifecycle'] = 'construction'
      })
    end)
  end)
end)
