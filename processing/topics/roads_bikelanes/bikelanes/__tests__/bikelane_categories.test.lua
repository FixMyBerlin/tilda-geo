describe('bikelane_categories', function()
  local osm2pgsql = require('topics.helper.osm2pgsql')
  local bikelane_categories = require('topics.roads_bikelanes.bikelanes.bikelane_categories')
  local log = require('topics.helper.log')
  local extract_categories_by_side = require('topics.roads_bikelanes.bikelanes.helper.extract_categories_by_side')
  local categorize_bikelane = bikelane_categories.categorize_bikelane

  describe('`footAndCyclewaySegregated`:', function()
    it('`hw=cycleway` should get the category', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['traffic_sign'] = 'DE:241',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'footAndCyclewaySegregated_adjoiningOrIsolated')
    end)

    -- Case: https://www.openstreetmap.org/way/210889264
    --       https://www.openstreetmap.org/way/210889264/history/9
    -- The foot- and cycleway are mapped separately but both have the traffic_sign, which is valid.
    -- We now ignore those geometries and hope that the cycleway actually was mapped separately.
    it('`hw=footway` should not get the category', function()
      local tags = {
        ['highway'] = 'footway',
        ['traffic_sign'] = 'DE:241',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)
  end)

  describe('`footAndCyclewaySegregated` mapped as two lines (traffic_mode:<side>=foot):', function()
    local function category(extra)
      local tags = { ['highway'] = 'cycleway', ['is_sidepath'] = 'yes', ['traffic_sign'] = 'none' }
      for key, value in pairs(extra) do tags[key] = value end
      return categorize_bikelane(tags).id
    end

    it('footway right of the cycleway', function()
      assert.are.equal('footAndCyclewaySegregated_adjoining', category({ ['traffic_mode:right'] = 'foot' }))
    end)

    it('footway left of the cycleway', function()
      assert.are.equal('footAndCyclewaySegregated_adjoining', category({ ['traffic_mode:left'] = 'foot' }))
    end)

    it('a separation on the footway side makes it a cycleway', function()
      assert.are.equal('cycleway_adjoining', category({ ['traffic_mode:left'] = 'foot', ['separation:left'] = 'kerb' }))
    end)

    it('a separation on the other side does not matter', function()
      assert.are.equal('footAndCyclewaySegregated_adjoining', category({ ['traffic_mode:left'] = 'foot', ['separation:right'] = 'kerb' }))
    end)
  end)

  describe('`footAndCyclewayShared` with highway=service:', function()
    it('should get the category for service road with bicycle=designated, foot=designated, segregated=no', function()
      local tags = {
        ['bicycle'] = 'designated',
        ['foot'] = 'designated',
        ['highway'] = 'service',
        ['motor_vehicle'] = 'no',
        ['segregated'] = 'no',
        ['service'] = 'emergency_access',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'footAndCyclewayShared_isolated')
    end)
  end)

  describe('Lane mapped as a line of its own (`highway=cycleway`):', function()
    ---@param extra table
    ---@return string
    local function category(extra)
      local tags = { highway = 'cycleway', is_sidepath = 'yes', oneway = 'yes', traffic_sign = 'none' }
      for key, value in pairs(extra) do tags[key] = value end
      return extract_categories_by_side({ tags = tags, id = 1, type = 'way' }).self.category.id
    end

    for lane, expected in pairs({ advisory = 'cyclewayOnHighway_advisory', exclusive = 'cyclewayOnHighway_exclusive' }) do
      -- `cycleway:lane=exclusive`: https://www.openstreetmap.org/way/1526224857/history/3
      it('`' .. lane .. '` with `cycleway=lane`, either key for the type', function()
        assert.are.equal(expected, category({ cycleway = 'lane', ['cycleway:lane'] = lane }))
        assert.are.equal(expected, category({ cycleway = 'lane', lane = lane }))
      end)

      -- `lane=advisory`: https://www.openstreetmap.org/way/1526224857/history/2
      it('`' .. lane .. '` without `cycleway=lane`, either key for the type', function()
        assert.are.equal(expected, category({ ['cycleway:lane'] = lane }))
        assert.are.equal(expected, category({ lane = lane }))
      end)
    end

    it('`cycleway:lane` wins over `lane`', function()
      assert.are.equal('cyclewayOnHighway_advisory', category({ ['cycleway:lane'] = 'advisory', lane = 'exclusive' }))
    end)

    it('the type of the lane wins over the sign DE:237', function()
      assert.are.equal('cyclewayOnHighway_exclusive', category({ ['cycleway:lane'] = 'exclusive', traffic_sign = 'DE:237' }))
    end)

    it('`cycleway=lane` without a type stays unclear', function()
      assert.are.equal('cyclewayOnHighway_advisoryOrExclusive', category({ cycleway = 'lane' }))
    end)

    it('another `cycleway=*` value wins over the type of the lane', function()
      assert.are.equal('crossing', category({ cycleway = 'crossing', ['cycleway:lane'] = 'exclusive' }))
      assert.are.equal('cyclewayLink', category({ cycleway = 'link', lane = 'advisory' }))
      assert.are.equal('cycleway_adjoining', category({ cycleway = 'track', lane = 'exclusive' }))
    end)

    it('other `lane` values are no lane', function()
      assert.are.equal('cycleway_adjoining', category({ lane = 'yes' }))
    end)

    it('a side of a road needs `cycleway:<side>=lane`', function()
      local result = extract_categories_by_side({
        tags = { highway = 'secondary', ['cycleway:right'] = 'lane', ['cycleway:both:lane'] = 'advisory' },
        id = 1,
        type = 'way',
      })
      assert.are.equal('cyclewayOnHighway_advisory', result.right.category.id)
      assert.are.equal('needsClarification', result.left.category.id)
    end)
  end)

  describe('`cyclewaySeparated`:', function()
    it('cycleway with sign', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['traffic_sign'] = 'DE:237',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_adjoiningOrIsolated')
    end)
    it('cycleway with sign but lane', function()
      local tags = {
        -- Those are the transformed tags
        ['highway'] = 'cycleway',
        ['cycleway'] = 'lane',
        ['traffic_sign'] = 'DE:237',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cyclewayOnHighway_advisoryOrExclusive')
    end)
    it('cycleway isolated', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_adjoining')
    end)
    it('cycleway=sidepath is an adjoining cycleway', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'sidepath',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_adjoining')
    end)
    it('cycleway=sidepath with is_sidepath=no is an isolated cycleway', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'sidepath',
        ['is_sidepath'] = 'no',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_isolated')
    end)
    it('cycleway:right=sidepath on a road stays unclear', function()
      local input_object = {
        tags = {
          highway = 'residential',
          ['cycleway:right'] = 'sidepath',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)
      assert.are.equal(categorized.right.category.id, 'needsClarification')
    end)
    it('cycleway adjoining', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'no',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_isolated')
    end)
    it('unsigned cycleway with traffic_sign=none', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['traffic_sign'] = 'none',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_adjoiningOrIsolated')
    end)
    it('unsigned cycleway without traffic_sign stays unclear', function()
      local tags = {
        ['highway'] = 'cycleway',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'needsClarification')
    end)
    it('a lane between the car lanes with traffic_sign=none on the road side is no unsigned cycleway', function()
      -- Like way 529891428 in Berlin: the 'Angstweiche' is also tagged as `cycleway:right:*`
      local input_object = {
        tags = {
          highway = 'secondary',
          oneway = 'yes',
          lanes = '3',
          ['cycleway:lanes'] = 'no|no|lane|no',
          ['bicycle:lanes'] = 'yes|no|designated|yes',
          ['vehicle:lanes'] = 'yes|yes|no|yes',
          ['cycleway:left'] = 'no',
          ['cycleway:right:lane'] = 'advisory',
          ['cycleway:right:traffic_sign'] = 'none',
          ['traffic_sign'] = 'none',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)
      assert.are_not.equal(categorized.right.category and categorized.right.category.id, 'cycleway_adjoiningOrIsolated')
      assert.are_not.equal(categorized.right.category and categorized.right.category.id, 'cycleway_adjoining')
      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
    end)
  end)

  describe('`needsClarification`:', function()
    it('cw=shared is ignored', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'shared',
      }
      -- log(categorize_bikelane(tags))
      assert.are.equal(categorize_bikelane(tags), nil)
    end)

    it('footway + bicycle=designated', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'designated',
      }
      -- log(categorize_bikelane(tags))
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'needsClarification')
    end)

    it('path + bicycle=designated', function()
      local tags = {
        ['highway'] = 'path',
        ['bicycle'] = 'designated',
      }
      -- log(categorize_bikelane(tags))
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'needsClarification')
    end)
  end)

  describe('`cyclewayOnHighwayProtected`:', function()
    it('works', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
      }
      -- log(categorize_bikelane(tags))
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cyclewayOnHighwayProtected')
    end)

    it('but not for Hochboardradwege', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'kerb',
      }
      -- log(categorize_bikelane(tags))
      local category = categorize_bikelane(tags).id
      assert.are.equal(category, 'cycleway_adjoining')
    end)

    it('but not for the cycle half of a segregated foot and cycle path mapped as two lines (bollards)', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
        ['traffic_mode:right'] = 'foot',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal('footAndCyclewaySegregated_adjoining', category)
    end)

    it('but not for the cycle half of a segregated foot and cycle path mapped as two lines (parking)', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['traffic_mode:left'] = 'parking',
        ['traffic_mode:right'] = 'foot',
        ['separation:right'] = 'no',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal('footAndCyclewaySegregated_adjoining', category)
    end)

    it('two lines drawn against the way (oneway=-1): the footway on the left makes it segregated', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['oneway'] = '-1',
        ['separation:right'] = 'bollard',
        ['traffic_mode:left'] = 'foot',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal('footAndCyclewaySegregated_adjoining', category)
    end)

    it('highway=path + bicycle=designated with foot traffic on the far side stays a PBL', function()
      local tags = {
        ['highway'] = 'path',
        ['bicycle'] = 'designated',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
        ['traffic_mode:right'] = 'foot',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal('cyclewayOnHighwayProtected', category)
    end)

    it('a kerb towards the footway keeps a separate way a PBL', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
        ['traffic_mode:right'] = 'foot',
        ['separation:right'] = 'kerb',
      }
      local category = categorize_bikelane(tags).id
      assert.are.equal('cyclewayOnHighwayProtected', category)
    end)

    -- Test case based on https://www.openstreetmap.org/way/80706109
    -- This has cycleway:left:lane=advisory, so it should NOT be PBL (excluded by advisory check)
    it('should not be PBL when lane=advisory even with physical separation', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:lane'] = 'advisory',
          ['cycleway:left:separation:left'] = 'vertical_panel',
          ['bicycle:lanes:backward'] = 'designated|no|yes', -- does nothing
          ['cycleway:lanes:backward'] = 'lane|no|no', -- does nothing
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)
      assert.are.equal(categorized.left.category.id, 'cyclewayOnHighway_advisory')
    end)

    -- Test case with exclusive lane and physical separation, without :backward on lanes
    -- This should be PBL if traffic_mode:right is not motor_vehicle
    it('should be PBL with exclusive lane and physical separation when traffic_mode:right is not motor_vehicle', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'exclusive',
          ['cycleway:right:separation:left'] = 'vertical_panel',
          ['bicycle:lanes'] = 'no|designated|no|yes',
          ['cycleway:lanes'] = 'no|lane|no|no',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)
      -- Should be PBL because separation:left exists and traffic_mode:right is nil (not motor_vehicle)
      assert.are.equal(categorized.right.category.id, 'cyclewayOnHighwayProtected')
      -- And this is not rendered (?)
      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
    end)

    it('should be only(!) cyclewayOnHighwayBetweenLanes when separation:left=<protection> but traffic_mode:right=motor_vehicle', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'exclusive',
          ['cycleway:right:separation:left'] = 'vertical_panel',
          ['cycleway:right:traffic_mode:right'] = 'motor_vehicle',
          ['bicycle:lanes'] = 'no|designated|no|yes',
          ['cycleway:lanes'] = 'no|lane|no|no',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)
      -- log(categorized)
      assert.are.equal(categorized.left.category, nil)
      assert.are.equal(categorized.right.category, nil)
      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
    end)

    describe('second left/right in the riding direction (see `carriageway_side`)', function()
      ---@param tags table
      local function categories(tags)
        tags.highway = tags.highway or 'secondary'
        return extract_categories_by_side({ tags = tags, id = 1, type = 'way' })
      end

      it('two-way road, left lane rides against the way: separation:left protects (Hermannstraße w998258847)', function()
        local categorized = categories({
          ['cycleway:left'] = 'lane',
          ['cycleway:left:separation:left'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('road side: foot traffic on the far side keeps the PBL (Hermannstraße w29892616)', function()
        local categorized = categories({
          ['cycleway:left'] = 'track',
          ['cycleway:left:separation:left'] = 'vertical_panel',
          ['cycleway:left:traffic_mode:right'] = 'foot',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('two-way road, right lane: separation:left protects', function()
        local categorized = categories({
          ['cycleway:right'] = 'lane',
          ['cycleway:right:separation:left'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.right.category.id)
      end)

      it('oneway=yes, left lane: separation:right protects', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:separation:right'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=yes, left lane: separation:left is on the kerb side and does not protect', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:separation:left'] = 'bollard',
        })
        assert.are_not.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=yes, left lane: parking on the carriageway side (traffic_mode:right) protects', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:traffic_mode:right'] = 'parking',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=yes, left lane: parking at the kerb (traffic_mode:left) does not protect', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:traffic_mode:left'] = 'parking',
        })
        assert.are_not.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=yes, left lane: motor_vehicle on the kerb side blocks the separation (w80706109 mirrored)', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:separation:right'] = 'vertical_panel',
          ['cycleway:left:traffic_mode:left'] = 'motor_vehicle',
        })
        assert.are_not.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=-1, right lane: separation:right protects', function()
        local categorized = categories({
          oneway = '-1',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:separation:right'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.right.category.id)
      end)

      it('contraflow cycleway:left:oneway=-1 on oneway=yes: separation:left protects', function()
        local categorized = categories({
          oneway = 'yes',
          ['oneway:bicycle'] = 'no',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:oneway'] = '-1',
          ['cycleway:left:separation:left'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('oneway=yes, cycleway:both:separation:left: protects only the right lane', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:both'] = 'lane',
          ['cycleway:both:separation:left'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.right.category.id)
        assert.are_not.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('two-way road, right lane with motor traffic on the far side: separation there protects', function()
        local categorized = categories({
          ['cycleway:right'] = 'lane',
          ['cycleway:right:traffic_mode:right'] = 'motor_vehicle',
          ['cycleway:right:separation:right'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.right.category.id)
      end)

      it('oneway=yes, left lane with motor traffic on the far side (traffic_mode:left): separation:left protects', function()
        local categorized = categories({
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:traffic_mode:left'] = 'motor_vehicle',
          ['cycleway:left:separation:left'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', categorized.left.category.id)
      end)

      it('separate cycleway with oneway=-1: the road is right of the way', function()
        local protected = categorize_bikelane({
          highway = 'cycleway',
          is_sidepath = 'yes',
          oneway = '-1',
          ['separation:right'] = 'bollard',
        })
        assert.are.equal('cyclewayOnHighwayProtected', protected.id)
        local not_protected = categorize_bikelane({
          highway = 'cycleway',
          is_sidepath = 'yes',
          oneway = '-1',
          ['separation:left'] = 'bollard',
        })
        assert.are_not.equal('cyclewayOnHighwayProtected', not_protected.id)
      end)
    end)

    it('should not be PBL when segregated=yes is present even with separation:left=bollard', function()
      -- Test case: path with segregated=yes and separation:left=bollard
      -- The separation:left condition should NOT trigger because segregated=yes indicates
      -- infrastructure not on the road ('Seitenraum')
      local tags = {
        ['bicycle'] = 'designated',
        ['foot'] = 'designated',
        ['highway'] = 'path',
        ['is_sidepath'] = 'yes',
        ['segregated'] = 'yes',
        ['separation:left'] = 'bollard',
      }
      local category = categorize_bikelane(tags)
      -- When segregated=yes is present, separation:left should not trigger PBL
      -- With segregated=yes, it should match footAndCyclewaySegregated instead
      assert.are.equal(category.id, 'footAndCyclewaySegregated_adjoining')
    end)

    it('is PBL for a separate highway=path with bicycle=designated', function()
      local tags = {
        ['highway'] = 'path',
        ['bicycle'] = 'designated',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
      }
      assert.are.equal(categorize_bikelane(tags).id, 'cyclewayOnHighwayProtected')
    end)

    it('is not PBL for a separate footway with bicycle=designated', function()
      local tags = {
        ['highway'] = 'footway',
        ['footway'] = 'sidewalk',
        ['bicycle'] = 'designated',
        ['separation:left'] = 'bump',
      }
      assert.are.equal(categorize_bikelane(tags).id, 'needsClarification')
    end)

    it('is no bikelane for a separate highway=service with bicycle=yes', function()
      local tags = {
        ['highway'] = 'service',
        ['bicycle'] = 'yes',
        ['is_sidepath'] = 'yes',
        ['separation:left'] = 'bollard',
      }
      assert.are.equal(categorize_bikelane(tags), nil)
    end)
  end)

  describe('`footwayBicycleYes` with mtb:scale conditions:', function()
    it('should return footwayBicycleYes when mtb:scale is nil', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoiningOrIsolated')
    end)

    it('should return nil when mtb:scale is 0 without traffic_sign or is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return nil when mtb:scale is not_number', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = 'not_number',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return nil when mtb:scale is 0+ without traffic_sign or is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0+',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return footwayBicycleYes when mtb:scale is 0- with traffic_sign', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0-',
        ['traffic_sign'] = 'DE:1022-10',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoiningOrIsolated')
    end)

    it('should return footwayBicycleYes when mtb:scale is +0 with is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '+0',
        ['is_sidepath'] = 'yes',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoining')
    end)

    it('should return nil when mtb:scale is unknown', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = 'unknown',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return footwayBicycleYes when mtb:scale is 0 with traffic_sign', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = 0,
        ['traffic_sign'] = 'DE:1022-10',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoiningOrIsolated')
    end)

    it('should return footwayBicycleYes when mtb:scale is 0 with traffic_sign', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0',
        ['traffic_sign'] = 'DE:1022-10',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoiningOrIsolated')
    end)

    it('should return footwayBicycleYes when mtb:scale is 0 with is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0',
        ['is_sidepath'] = 'yes',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoining')
    end)

    it('should return nil when mtb:scale is 0 without traffic_sign or is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '0',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return nil when mtb:scale is 1', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '1',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should work with path highway and mtb:scale is 0 with is_sidepath', function()
      local tags = {
        ['highway'] = 'path',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = 0,
        ['is_sidepath'] = 'yes',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result.id, 'footwayBicycleYes_adjoining')
    end)

    it('should work with path highway and mtb:scale >= 3', function()
      local tags = {
        ['highway'] = 'path',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = '3',
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)

    it('should return nil when mtb:scale is 0 but no traffic_sign or is_sidepath', function()
      local tags = {
        ['highway'] = 'footway',
        ['bicycle'] = 'yes',
        ['mtb:scale'] = 0,
      }
      local result = categorize_bikelane(tags)
      assert.are.equal(result, nil)
    end)
  end)

  describe('`crossing` category:', function()
    it('should categorize cycleway:right=lane + cycleway:right:lane=crossing as crossing', function()
      local input_object = {
        tags = {
          ['highway'] = 'secondary',
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'crossing',
        },
        id = 1,
        type = 'way'
      }

      local categories = extract_categories_by_side(input_object)

      -- Test right category - should be crossing, not cyclewayOnHighway_advisoryOrExclusive
      assert.are.equal(categories.right.category.id, 'crossing')
      assert.are.equal(categories.right.tags.highway, 'cycleway')
      assert.are.equal(categories.right.tags.cycleway, 'lane')
      assert.are.equal(categories.right.tags.lane, 'crossing')
    end)

    it('should categorize short crossing (< 100m) as crossing', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'crossing',
        ['_length'] = 50,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'crossing')
    end)

    it('should categorize short shared crossing (< 100m) as crossing', function()
      local tags = {
        ['highway'] = 'path',
        ['path'] = 'crossing',
        ['bicycle'] = 'designated',
        ['foot'] = 'designated',
        ['_length'] = 50,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'crossing')
    end)

    it('should categorize long crossing (> 100m) as needsClarification', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'crossing',
        ['_length'] = 150,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'needsClarification')
    end)

    it('should categorize long shared crossing (> 100m) as needsClarification', function()
      local tags = {
        ['highway'] = 'path',
        ['path'] = 'crossing',
        ['bicycle'] = 'designated',
        ['foot'] = 'designated',
        ['_length'] = 200,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'needsClarification')
    end)

    it('should categorize crossing with is_sidepath as needsClarification (not cycleway_adjoining)', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'crossing',
        ['is_sidepath'] = 'yes',
        ['_length'] = 150,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'needsClarification')
    end)

    it('should categorize short crossing with is_sidepath as crossing (not cycleway_adjoining)', function()
      local tags = {
        ['highway'] = 'cycleway',
        ['cycleway'] = 'crossing',
        ['is_sidepath'] = 'yes',
        ['_length'] = 50,
      }
      local category = categorize_bikelane(tags)
      assert.are.equal(category.id, 'crossing')
    end)
  end)

  describe('`sharedBus*` categories', function()
    it('Create one shared bus category when both `share_busway` and traffic_sign are given', function()
      -- https://www.openstreetmap.org/way/461840225
      -- Create input object for the helper
      local input_object = {
        tags = {
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'share_busway',
          ['dual_carriageway'] = 'yes',
          -- ['foot'] = 'use_sidepath',
          ['highway'] = 'primary_link',
          ['lanes'] = '3',
          ['lanes:psv'] = '1',
          -- ['lit'] = 'yes',
          -- ['mapillary'] = '2168167686701777',
          -- ['maxspeed'] = '50',
          -- ['name'] = 'Friedenstraße',
          -- ['name:etymology:wikidata'] = 'Q39614',
          -- ['oneway'] = 'yes',
          -- ['parking:both'] = 'no',
          -- ['postal_code'] = '12107',
          ['psv:lanes'] = 'yes|yes|designated',
          -- ['ref'] = 'B 101',
          ['sidewalk:left'] = 'no',
          ['sidewalk:right'] = 'separate',
          -- ['smoothness'] = 'good',
          -- ['surface'] = 'asphalt',
          ['traffic_sign'] = 'DE:245,1022-10',
          ['turn:lanes'] = 'right|right|right',
          -- ['width'] = '10',
        },
        id = 1,
        type = 'way'
      }

      local categories = extract_categories_by_side(input_object)

      -- Test self category
      assert.are.equal(categories.self.category, nil)
      assert.are.equal(categories.self.tags.highway, 'primary_link')
      assert.are.equal(categories.self.tags.traffic_sign, 'DE:245,1022-10')

      -- Test left category
      assert.are.equal(categories.left.category.id, 'data_no')
      assert.are.equal(categories.left.tags.highway, 'cycleway')
      assert.are.equal(categories.left.tags.cycleway, 'no')
      assert.are.equal(categories.left.tags.traffic_sign, nil)
      assert.are.equal(categories.left.tags._parent.traffic_sign, 'DE:245,1022-10')

      -- Test right category
      assert.are.equal(categories.right.category.id, 'sharedBusLaneBusWithBike')
      assert.are.equal(categories.right.tags.highway, 'cycleway')
      assert.are.equal(categories.right.tags.cycleway, 'share_busway')
      assert.are.equal(categories.right.tags.traffic_sign, 'DE:245,1022-10')
      assert.are.equal(categories.right.tags._parent.traffic_sign, 'DE:245,1022-10')
    end)

    it('should be sharedBusLaneBusWithBike and NOT cyclewayOnHighwayProtected when share_busway has physical separation', function()
      local input_object = {
        tags = {
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'share_busway',
          ['cycleway:right:buffer'] = 'no',
          ['cycleway:right:oneway'] = 'yes',
          ['cycleway:right:separation:left'] = 'vertical_panel',
          ['dual_carriageway'] = 'yes',
          ['highway'] = 'primary',
          ['name'] = 'Spittelmarkt',
          ['oneway'] = 'yes',
        },
        id = 1,
        type = 'way'
      }

      local categories = extract_categories_by_side(input_object)

      -- Right category should be sharedBusLaneBusWithBike, NOT cyclewayOnHighwayProtected
      assert.are.equal(categories.right.category.id, 'sharedBusLaneBusWithBike')
      assert.are.equal(categories.right.tags.highway, 'cycleway')
      assert.are.equal(categories.right.tags.cycleway, 'share_busway')
      assert.are.equal(categories.right.tags['separation:left'], 'vertical_panel')
    end)
  end)

  describe('`cyclewayOnHighway*`', function()
    it('Take with `cycleway:right:width` when given', function()
      local input_object = {
        tags = {
          ['highway'] = 'secondary',
          ['cycleway:lanes'] = 'no|lane|no|lane',
          ['width:lanes'] = '|11||99',
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'advisory',
          ['cycleway:right:width'] = '55',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)

      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
      assert.are.equal(categorized.self.tags.width, '11')

      assert.are.equal(categorized.left.category.id, 'data_no')

      assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_advisory')
      assert.are.equal(categorized.right.tags.width, '55')
    end)

    it('Take with `width:lanes` when none given', function()
      local input_object = {
        tags = {
          ['highway'] = 'secondary',
          ['cycleway:lanes'] = 'no|lane|no|lane',
          ['width:lanes'] = '|11||44',
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'advisory',
          -- ['cycleway:right:width'] = '55',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)

      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
      assert.are.equal(categorized.self.tags.width, '11')

      assert.are.equal(categorized.left.category.id, 'data_no')

      assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_advisory')
      assert.are.equal(categorized.right.tags.width, '44')
    end)

    it('But only take `width:lane` when actual Schutzstreifen', function()
      local input_object = {
        tags = {
          ['highway'] = 'secondary',
          ['cycleway:lanes'] = 'no|lane|no',
          ['width:lanes'] = '11|12|13',
          ['cycleway:left'] = 'no',
          ['cycleway:right'] = 'lane',
        },
        id = 1,
        type = 'way'
      }
      local categorized = extract_categories_by_side(input_object)

      assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
      assert.are.equal(categorized.self.tags.width, '12')

      assert.are.equal(categorized.left.category.id, 'data_no')

      assert.are.equal(categorized.right.category, nil)
      assert.are.equal(categorized.right.tags.width, nil)
    end)
  end)

  describe('Richard-von-Weizsäcker-Platz test case:', function()
    it('should categorize left as crossing (even with physical separation) and right as cyclewayOnHighwayProtected, self should have no category', function()
      local input_object = {
        tags = {
          ['cycleway:both'] = 'lane',
          ['cycleway:left:buffer'] = 'no',
          ['cycleway:left:lane'] = 'crossing',
          ['cycleway:left:marking:left'] = 'dashed_line',
          ['cycleway:left:traffic_sign'] = 'DE:237',
          ['cycleway:right:buffer'] = 'no',
          ['cycleway:right:lane'] = 'exclusive',
          ['cycleway:right:marking:left'] = 'dashed_line',
          ['cycleway:right:separation:right'] = 'kerb;bollard',
          ['highway'] = 'secondary',
        },
        id = 1,
        type = 'way'
      }

      local categorized = extract_categories_by_side(input_object)
      assert.are.equal(categorized.self.category, nil)

      -- Left should be categorized as crossing (excluded from PBL even with physical separation)
      assert.are.equal(categorized.left.category.id, 'crossing')
      assert.are.equal(categorized.left.tags.highway, 'cycleway')
      assert.are.equal(categorized.left.tags.cycleway, 'lane')
      assert.are.equal(categorized.left.tags.lane, 'crossing')
      assert.are.equal(categorized.left.tags.traffic_sign, 'DE:237')

      assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_exclusive')
      assert.are.equal(categorized.right.tags.highway, 'cycleway')
      assert.are.equal(categorized.right.tags.cycleway, 'lane')
      assert.are.equal(categorized.right.tags.lane, 'exclusive')
      assert.are.equal(categorized.right.tags['separation:right'], 'kerb;bollard')
    end)
  end)

  describe('is_own_cycling_facility', function()
    local is_own = bikelane_categories.is_own_cycling_facility

    it('matches bicycleRoad and pedestrianAreaBicycleYes', function()
      assert.is_true(is_own({ bicycle_road = 'yes' }))
      assert.is_true(is_own({ traffic_sign = 'DE:244.1' }))
      assert.is_true(is_own({ highway = 'pedestrian', bicycle = 'yes' }))
      assert.is_true(is_own({ highway = 'pedestrian', bicycle = 'designated' }))
    end)

    it('is false for ordinary paths', function()
      assert.is_falsy(is_own({ highway = 'cycleway' }))
      assert.is_falsy(is_own({ highway = 'pedestrian' }))
      assert.is_falsy(is_own({}))
    end)
  end)
end)
