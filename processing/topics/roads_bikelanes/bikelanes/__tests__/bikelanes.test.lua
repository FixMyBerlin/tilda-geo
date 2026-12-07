describe('bikelanes', function()
  local osm2pgsql = require('topics.helper.osm2pgsql')
  local bikelanes = require('topics.roads_bikelanes.bikelanes.extract_bikelanes')
  local extract_categories_by_side = require('topics.roads_bikelanes.bikelanes.helper.extract_categories_by_side')

  ---@param input_object { tags: table, id: number|string, type: string }
  ---@return table
  local function run_bikelanes(input_object)
    input_object.tags._id = input_object.id
    input_object.tags._type = input_object.type
    local way_id = input_object.type .. '/' .. input_object.id
    return bikelanes(input_object.tags, way_id)
  end

  describe('Rejected values:', function()
    it('are not published and are recorded under the OSM key that was read', function()
      local result = run_bikelanes({
        tags = { highway = 'cycleway', ['separation:left'] = 'unknown_value', ['surface:colour'] = 'purple', bridge = 'maybe' },
        id = 1,
        type = 'way',
      })

      assert.is_nil(result[1].separation_left)
      assert.is_nil(result[1].surface_color)
      assert.is_nil(result[1].bridge)
      assert.are.same({ ['separation:left'] = 'unknown_value', ['surface:colour'] = 'purple', bridge = 'maybe' }, result[1]._replaced_tags)
    end)
  end)

  describe('Handle `traffic_sign`:', function()
    it('processes descriptive German traffic signs', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          bicycle_road = 'yes',
          traffic_sign = 'Rad/Fuß: Fußgänger haben Vorrang.',
        },
        id = 1,
        type = 'way',
      }
      local result = run_bikelanes(input_object)

      assert.are.equal(result[1].category, 'bicycleRoad')
      assert.are.equal(result[1].traffic_sign, 'Rad/Fuß: Fußgänger haben Vorrang.')
    end)
  end)

  describe('Handle `width`:', function()
    it('handels width on centerline', function()
      local input_object = {
        tags = {
          highway = 'residential',
          width = '5 m',
          bicycle_road = 'yes',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'bicycleRoad')
      assert.are.equal(result[1].width, 5)
    end)

    it('handels explicit width on transformed objects', function()
      local input_object = {
        tags = {
          highway = 'residential',
          width = '10 m',
          ['cycleway:left'] = 'track',
          ['cycleway:left:width'] = '5 m',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'cycleway_adjoining')
      assert.are.equal(result[1].width, 5)
    end)

    it('sets parent_maxspeed on virtual bikelanes', function()
      local input_object = {
        tags = {
          highway = 'residential',
          maxspeed = '30',
          ['cycleway:left'] = 'track',
        },
        id = 1,
        type = 'way',
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].parent_road, 'residential')
      assert.are.equal(result[1].parent_maxspeed, 30)
      assert.is_nil(result[1].adjoining_road)
    end)

    it('sets adjoining_* on standalone path bikelanes even when estimation says assumed_no', function()
      local input_object = {
        tags = {
          highway = 'path',
          bicycle = 'designated',
          foot = 'designated',
          segregated = 'yes',
          _is_sidepath = 'assumed_no',
          _sidepath_adjoining_road = 'tertiary',
          _sidepath_adjoining_maxspeed = '50',
        },
        id = 1,
        type = 'way',
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].adjoining_road, 'tertiary')
      assert.are.equal(result[1].adjoining_maxspeed, 50)
    end)

    it('does not set adjoining_* on Fahrradstraße (own traffic, not a neighbour)', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          bicycle_road = 'yes',
          _sidepath_adjoining_road = 'residential',
          _sidepath_adjoining_maxspeed = '30',
        },
        id = 1,
        type = 'way',
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'bicycleRoad')
      assert.is_nil(result[1].adjoining_road)
    end)

    it('handels nested width on paths', function()
      local input_object = {
        tags = {
          highway = 'path',
          bicycle = 'designated',
          foot = 'designated',
          segregated = 'yes',
          is_sidepath = 'yes',
          ['cycleway:width'] = '5 m',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'footAndCyclewaySegregated_adjoining')
      assert.are.equal(result[1].width, 5)
    end)

    it('handles source:cycleway:left:width for width_source', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['cycleway:left'] = 'lane',
          ['source:cycleway:left:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handles source:sidewalk:both:width for width_source', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['sidewalk:left'] = 'yes',
          ['sidewalk:left:bicycle'] = 'yes',
          ['source:sidewalk:both:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handles source:cycleway:width for lane (general, no side) for width_source', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['cycleway:left'] = 'lane',
          ['source:cycleway:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handles source:cycleway:width for path (general, no side) for width_source', function()
      local input_object = {
        tags = {
          highway = 'path',
          ['bicycle'] = 'designated',
          ['foot'] = 'designated',
          ['source:cycleway:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handles source:cycleway:width for centerline footway+bicycle=yes for width_source', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['sidewalk:left'] = 'yes',
          ['sidewalk:left:bicycle'] = 'yes',
          ['source:cycleway:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handles source:cycleway:width for footway+bicycle=yes for width_source', function()
      local input_object = {
        tags = {
          highway = 'footway',
          ['bicycle'] = 'yes',
          ['source:cycleway:width'] = 'infra3D',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[1]
      assert.are.equal(result_left.width_source, 'infra3D')
    end)

    it('handle sidewalk bike infra', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:both'] = 'no',
          ['sidewalk'] = 'both',
          ['sidewalk:left:bicycle'] = 'yes',
          ['sidewalk:left:width'] = '2.3',
          ['source:sidewalk:left:width'] = 'infra3D',
          ['sidewalk:left:surface'] = 'asphalt',
          ['sidewalk:left:traffic_sign'] = 'DE:239,1022-10',
          ['sidewalk:right:surface'] = 'paving_stones',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      local result_left = result[3]
      assert.are.equal(result_left.category, 'footwayBicycleYes_adjoining')
      assert.are.equal(result_left.width, 2.3)
      assert.are.equal(result_left.width_source, 'infra3D')
      assert.are.equal(result_left.surface, 'asphalt')
      assert.are.equal(result_left.traffic_sign, 'DE:239,1022-10')
    end)
  end)

  describe('Handle `mapillary*` cases', function()
    it('simple mapillary', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          bicycle_road = 'yes',
          mapillary = 'm123',
          ['mapillary:forward'] = 'mf123',
          ['mapillary:backward'] = 'mb123',
          ['source:traffic_sign:forward:mapillary'] = 'stmf123',
          ['source:traffic_sign:backward:mapillary'] = 'stmf123',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal('bicycleRoad', result[1].category)
      assert.are.equal('m123', result[1].mapillary)
      assert.are.equal('mf123', result[1]['mapillary_forward'])
      assert.are.equal('mb123', result[1]['mapillary_backward'])
      assert.are.equal('stmf123', result[1]['mapillary_traffic_sign'])
    end)

    it('left right mapillary', function()
      local input_object = {
        tags = {
          highway = 'primary',
          mapillary = 'm123',
          ['cycleway:right'] = 'lane',
          ['cycleway:right:lane'] = 'advisory',
          ['cycleway:right:mapillary'] = 'crm345',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)

      assert.are.equal('cyclewayOnHighway_advisory', result[1].category)
      assert.are.equal('crm345;m123', result[1].mapillary)
    end)

  end)

  describe('Handle footAndCyclewaySegregated with traffic_mode', function()
    it('simple footAndCyclewaySegregated', function()
      local input_object = {
        tags = {
          highway = 'path',
          bicycle = 'designated',
          foot = 'designated',
          segregated = 'yes',
          is_sidepath = 'yes',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'footAndCyclewaySegregated_adjoining')
    end)

    it('separate cycle and foot geometry with traffic_mode', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          ['traffic_mode:right'] = 'foot',
          is_sidepath = 'yes',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'footAndCyclewaySegregated_adjoining')
    end)

    it('separate cycle and foot geometry with traffic_mode and separation=no', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          ['traffic_mode:right'] = 'foot',
          ['separation:right'] = 'no',
          is_sidepath = 'yes',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'footAndCyclewaySegregated_adjoining')
    end)

    it('separate cycle and foot geometry with traffic_mode and separation=yes', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          ['traffic_mode:right'] = 'foot',
          ['separation:right'] = 'yes', -- not nil, not 'no'
          is_sidepath = 'yes',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'cycleway_adjoining')
    end)
  end)

  describe('explicit category tests', function()
    describe('Test cyclewayOnHighwayBetweenLanes (Angstweiche)', function()
      it('Both, Angstweiche (based on cycleway:lanes) AND Schutzstreifen', function()
        local input_object = {
          tags = {
            highway = 'tertiary',
            ['cycleway:right'] = 'lane',
            ['cycleway:right:lane'] = 'exclusive',
            -- The first `|lane|` is `cyclewayOnHighwayBetweenLanes`
            -- The second `|lane` is `cyclewayOnHighway_exclusive`
            ['cycleway:lanes'] = 'no|no|no|lane|no|lane',
            ['cycleway:right:traffic_sign'] = 'DE:237'
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_exclusive')
        assert.are.equal(categorized.right.tags.traffic_sign, 'DE:237')
        assert.are.equal(categorized.left.category, nil)
      end)

      it('Both, Angstweiche (based on bicycle:lanes) AND Schutzstreifen', function()
        local input_object = {
          tags = {
            highway = 'tertiary',
            ['cycleway:right'] = 'lane',
            ['cycleway:right:lane'] = 'exclusive',
            -- The first `|designated|` is `cyclewayOnHighwayBetweenLanes`
            -- The second `|designated` is `cyclewayOnHighway_exclusive`
            ['bicycle:lanes'] = 'no|no|no|designated|no|designated',
            ['cycleway:right:traffic_sign'] = 'DE:237'
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_exclusive')
        assert.are.equal(categorized.right.tags.traffic_sign, 'DE:237')
        assert.are.equal(categorized.left.category, nil)
      end)

      it('Only Angstweiche based on cycleway:lanes; also test extracting values from lanes', function()
        local input_object = {
          tags = {
            highway = 'tertiary',
            ['cycleway:right'] = 'lane',
            ['cycleway:right:lane'] = 'exclusive', -- No effect
            -- The first `|lane|` is `cyclewayOnHighwayBetweenLanes`
            -- There is no second `|lane` which would be `cyclewayOnHighway_exclusive`
            ['cycleway:lanes'] = 'no|no|no|lane|no',
            -- Extract values from *:lanes, specified in `BikelaneCategories`=>`cyclewayOnHighwayBetweenLanes`=>process
            ['width:lanes'] = '|||1.5|',
            ['surface:lanes'] = '|||foo|',
            ['surface:colour:lanes'] = '|||pink|',
            ['smoothness:lanes'] = 'a|b|c|great|d',
            ['source:width:lanes'] = 'a|b|c|Lorem Ipsum|d',
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.self.tags.width, '1.5')
        assert.are.equal(categorized.self.tags.surface, 'foo')
        assert.are.equal(categorized.self.tags['surface:colour'], 'pink')
        assert.are.equal(categorized.self.tags.smoothness, 'great')
        assert.are.equal(categorized.self.tags['source:width'], 'Lorem Ipsum')
        assert.are.equal(categorized.right.category, nil)
        assert.are.equal(categorized.left.category, nil)
      end)

      it('Only Angstweiche based on cycleway:lanes', function()
        local input_object = {
          tags = {
            highway = 'tertiary',
            ['cycleway:right'] = 'lane',
            ['cycleway:right:lane'] = 'exclusive', -- No effect
            -- The first `|designated|` is `cyclewayOnHighwayBetweenLanes`
            -- There is no second `|designated` which would be `cyclewayOnHighway_exclusive`
            ['bicycle:lanes'] = 'no|no|no|designated|no',
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.right.category, nil)
        assert.are.equal(categorized.left.category, nil)
      end)

      -- TBD: We dont support the forward/backward logic for this kind of data, yet.
      -- TBD: See https://github.com/FixMyBerlin/private-issues/issues/2791
      -- it('Handle forward/backward values', function()
      --   local input_object = {
      --     tags = {
      --       highway = 'tertiary',
      --       ['cycleway:right'] = 'lane',
      --       ['bicycle:lanes:forward'] = 'no|designated|no', -- index 2
      --       ['bicycle:lanes:backward'] = 'no|no|designated|no', -- index 3
      --       -- Extract values from *:lanes, specified in `BikelaneCategories`=>`cyclewayOnHighwayBetweenLanes`=>process
      --       ['width:lanes:forward'] = '|11|',
      --       ['width:lanes:backward'] = '||22|',
      --       ['surface:lanes'] = '|||foo|',
      --     },
      --     id = 1,
      --     type = 'way'
      --   }
      --   local categorized = extract_categories_by_side(input_object)
      --   assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
      --   assert.are.equal(categorized.self.tags.width, '11')
      --   assert.are.equal(categorized.right.category, nil)
      --   assert.are.equal(categorized.left.category, nil)
      -- end)

      it('https://www.openstreetmap.org/way/1133761836 creates two categories', function()
        local input_object = {
          tags = {
            highway = 'secondary',
            dual_carriageway = 'yes',
            foot = 'use_sidepath',
            lanes = 4,
            lit = 'yes',
            maxspeed = 50,
            name = 'Holzmarktstraße',
            oneway = 'yes',
            sidewalk_left = 'no',
            sidewalk_right = 'separate',
            smoothness = 'good',
            surface = 'asphalt',
            ['turn:lanes'] = 'left|through|through|through|right|right',
            ['vehicle:lanes'] = 'yes|yes|yes|no|yes|no',
            ['bicycle:lanes'] = 'no|no|no|designated|yes|designated', -- IMPORTANT
            ['cycleway:lanes'] = 'no|no|no|lane|no|lane', -- IMPORTANT
            ['cycleway:left'] = 'no',
            ['cycleway:right'] = 'lane', -- IMPORTANT
            ['cycleway:right:lane'] = 'exclusive', -- Applied to 'right'
            ['cycleway:right:width'] = '1.8' -- Applied to 'right'
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.self.tags.width, nil)
        assert.are.equal(categorized.right.category.id, 'cyclewayOnHighway_exclusive')
        assert.are.equal(categorized.right.tags.width, '1.8')
        assert.are.equal(categorized.left.category.id, 'data_no')
      end)

      it('https://www.openstreetmap.org/way/1138392687/history/5 creates one category', function()
        local input_object = {
          tags = {
            highway = 'tertiary',
            foot = 'use_sidepath',
            lanes = 3,
            lit = 'yes',
            maxspeed = 50,
            oneway = 'yes',
            surface = 'asphalt',
            ['sidewalk:left'] = 'no',
            ['sidewalk:right'] = 'separate',
            ['turn:lanes'] = 'left|through|through|right',
            ['vehicle:lanes'] = 'yes|yes|no|yes',
            ['bicycle:lanes'] = 'yes|no|designated|yes', -- IMPORTANT
            ['cycleway:lanes'] = 'no|no|lane|no', -- IMPORTANT
            ['cycleway:left'] = 'no',
            ['cycleway:right'] = 'lane', -- INGORED (no |lane or |designated at the end of the *:lanes tags)
            ['cycleway:right:lane'] = 'advisory',
            ['cycleway:right:oneway'] = 'yes', -- IGNORED
            ['cycleway:right:separation:left'] = 'no',
            ['cycleway:right:surface'] = 'asphalt',
            ['cycleway:right:surface:colour'] = 'red',
            ['cycleway:right:traffic:sign'] = 'none',
            ['cycleway:right:width'] = '1.25'
          },
          id = 1,
          type = 'way'
        }
        local categorized = extract_categories_by_side(input_object)
        assert.are.equal(categorized.self.category.id, 'cyclewayOnHighwayBetweenLanes')
        assert.are.equal(categorized.right.category, nil)
        assert.are.equal(categorized.left.category.id, 'data_no')
      end)
    end)

    it('Categories for protected bikelanes', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:right:separation:left'] = 'line',
          ['cycleway:left:separation:left'] = 'vertical_panel',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      for _, v in pairs(result) do
        if v._side == 'right' and v.prefix == 'cycleway' then
          assert.are.equal('needsClarification', v.category)
        end
        if v._side == 'left' and v.prefix == 'cycleway' then
          assert.are.equal('cyclewayOnHighwayProtected', v.category)
        end
      end
    end)

    it('Categories for protected bikelanes (traffic_mode:right=motor_vehicle)', function()
      local input_object = {
        tags = {
          highway = 'tertiary',
          ['cycleway:right:separation:left'] = 'no',
          ['cycleway:left:separation:left'] = 'vertical_panel',
          -- ['cycleway:left:traffic_mode:right'] = 'motor_vehicle'
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      for _, v in pairs(result) do
        if v._side == 'right' and v.prefix == 'cycleway' then
          -- Any `cycleway:(nil|both|right)` creates a transformed geometry for `right` which will fall back to `needsClarification` if no other tags are given
          assert.are.equal('needsClarification', v.category)
        end
        if v._side == 'left' and v.prefix == 'cycleway' then
          assert.are.equal('cyclewayOnHighwayProtected', v.category)
        end
      end
    end)

    it('Categories for protected bikelanes (only left)', function()
      local input_object = {
        highway = 'primary',
        tags = {
          ['cycleway:left'] = 'lane',
          ['cycleway:left:separation:left'] = 'bollard'
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      for _, v in pairs(result) do
        assert.are.equal('left', v._side) -- no 'right' side
        if v._side == 'left' and v.prefix == 'cycleway' then
          assert.are.equal('cyclewayOnHighway_advisoryOrExclusive', v.category)
        end
      end
    end)
  end)

  describe('Handle driveTrafficMode', function()
    it('apply nothing for invalide categories', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['cycleway:right'] = 'track',
          ['cycleway:right:segregated'] = 'yes',
          ['cycleway:right:traffic_mode:right'] = 'foot',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'footAndCyclewaySegregated_adjoining')
      assert.are.equal(result[1].traffic_mode_left, nil)
      assert.are.equal(result[1].traffic_mode_right, 'foot')
    end)

    it('apply both parking for bicycle road', function()
      local input_object = {
        tags = {
          highway = 'cycleway',
          bicycle_road = 'yes',
          ['parking:right'] = 'street_side',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'bicycleRoad')
      assert.are.equal(result[1].traffic_mode_left, nil)
      assert.are.equal(result[1].traffic_mode_right, 'parking')
    end)

    it('apply parking for bicycle lane', function()
      local input_object = {
        tags = {
          highway = 'primary',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:lane'] = 'advisory',
          ['parking:left'] = 'street_side',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'cyclewayOnHighway_advisory')
      assert.are.equal(result[1].traffic_mode_left, nil)
      assert.are.equal(result[1].traffic_mode_right, 'parking')
    end)

    it('apply parking on the kerb side of a left lane on oneway=yes', function()
      local input_object = {
        tags = {
          highway = 'primary',
          oneway = 'yes',
          ['cycleway:left'] = 'lane',
          ['cycleway:left:lane'] = 'advisory',
          ['parking:left'] = 'street_side',
        },
        id = 1,
        type = 'way'
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(result[1].category, 'cyclewayOnHighway_advisory')
      assert.are.equal(result[1].traffic_mode_left, 'parking')
      assert.are.equal(result[1].traffic_mode_right, nil)
      assert.is_true(result[1].offset > 0)
    end)
  end)

  describe('`oneway=-1` roads:', function()
    local function sides(result)
      local list = {}
      for _, row in ipairs(result) do
        if row.category ~= 'not_expected' then table.insert(list, row._side) end
      end
      table.sort(list)
      return list
    end

    it('puts `cycleway=lane` on the right in the direction of travel', function()
      assert.are.same(sides(run_bikelanes({ tags = { highway = 'residential', oneway = 'yes', cycleway = 'lane' }, id = 1, type = 'way' })), { 'right' })
      assert.are.same(sides(run_bikelanes({ tags = { highway = 'residential', oneway = '-1', cycleway = 'lane' }, id = 1, type = 'way' })), { 'left' })
    end)

    it('reads the traffic sign in the direction of travel of a separate cycleway', function()
      local result = run_bikelanes({
        tags = { highway = 'cycleway', oneway = '-1', ['traffic_sign:forward'] = 'DE:240', ['traffic_sign:backward'] = 'DE:237' },
        id = 1,
        type = 'way',
      })
      assert.are.equal('DE:237', result[1].traffic_sign)
    end)
  end)

  describe('Line direction and `offset` of lanes on the road:', function()
    local function by_side(result)
      local rows = {}
      for _, row in ipairs(result) do rows[row._side] = row end
      return rows
    end

    it('runs the left lane against the way on a two-way road, both lanes right of their line', function()
      local rows = by_side(run_bikelanes({
        tags = { highway = 'residential', ['cycleway:both'] = 'lane', ['cycleway:both:lane'] = 'advisory', width = '10' },
        id = 1,
        type = 'way',
      }))
      assert.is_true(rows.left._line_reversed)
      assert.is_false(rows.right._line_reversed)
      assert.are.equal(-5, rows.left.offset)
      assert.are.equal(-5, rows.right.offset)
    end)

    it('runs the left lane of a oneway road with the way, left of its line', function()
      local rows = by_side(run_bikelanes({
        tags = { highway = 'residential', oneway = 'yes', ['cycleway:left'] = 'lane', ['cycleway:left:lane'] = 'advisory', width = '10' },
        id = 1,
        type = 'way',
      }))
      assert.is_false(rows.left._line_reversed)
      assert.are.equal(5, rows.left.offset)
    end)

    it('runs a cycleway=opposite_lane against the way', function()
      local transform_cycleway_opposite_schema = require('topics.roads_bikelanes.helper.transform_tags.transform_cycleway_opposite_schema')
      local tags = { highway = 'residential', oneway = 'yes', cycleway = 'opposite_lane', width = '10' }
      transform_cycleway_opposite_schema(tags)
      local rows = by_side(run_bikelanes({
        tags = tags,
        id = 1,
        type = 'way',
      }))
      assert.is_true(rows.left._line_reversed)
      assert.are.equal(-5, rows.left.offset)
    end)
  end)

  describe('`oneway` without a tag on lanes and tracks tagged on the road:', function()
    it('assumes one direction for a shared lane on each side of the road', function()
      local function oneway_by_side(tags)
        local rows = {}
        for _, row in ipairs(run_bikelanes({ tags = tags, id = 1, type = 'way' })) do
          rows[row._side] = row.category .. ':' .. tostring(row.oneway)
        end
        return rows
      end
      assert.are.same(
        { right = 'sharedMotorVehicleLane:implicit_yes' },
        oneway_by_side({ highway = 'residential', ['cycleway:right'] = 'shared_lane' })
      )
      -- Without a side the whole road is shared: one row per side, each in one direction.
      assert.are.same(
        { left = 'sharedMotorVehicleLane:implicit_yes', right = 'sharedMotorVehicleLane:implicit_yes' },
        oneway_by_side({ highway = 'residential', cycleway = 'shared_lane' })
      )
      assert.are.same(
        { right = 'sharedMotorVehicleLane:no' },
        oneway_by_side({ highway = 'residential', ['cycleway:right'] = 'shared_lane', ['cycleway:right:oneway'] = 'no' })
      )
    end)

    it('assumes one direction for a lane and for a track with a lane on the other side', function()
      local result = run_bikelanes({
        tags = { highway = 'secondary', ['cycleway:left'] = 'track', ['cycleway:right'] = 'lane', ['cycleway:right:lane'] = 'exclusive' },
        id = 1,
        type = 'way',
      })
      local by_side = {}
      for _, row in ipairs(result) do by_side[row._side] = row end
      assert.are.equal('implicit_yes', by_side.left.oneway)
      assert.are.equal('implicit_yes', by_side.right.oneway)
    end)

    describe('a track tagged on the road follows the other side:', function()
      local function oneway_by_side(tags)
        local by_side = {}
        for _, row in ipairs(run_bikelanes({ tags = tags, id = 1, type = 'way' })) do
          if row._side ~= 'self' then by_side[row._side] = row.oneway end
        end
        return by_side
      end

      it('is one-way with a track on both sides', function()
        assert.are.same({ left = 'implicit_yes', right = 'implicit_yes' }, oneway_by_side({ highway = 'secondary', cycleway = 'track' }))
        assert.are.same({ left = 'implicit_yes', right = 'implicit_yes' }, oneway_by_side({ highway = 'secondary', ['cycleway:both'] = 'track' }))
      end)

      it('is one-way with a separately mapped path on the other side', function()
        assert.are.equal('implicit_yes', oneway_by_side({ highway = 'secondary', ['cycleway:left'] = 'separate', ['cycleway:right'] = 'track' }).right)
      end)

      it('is one-way with a sidewalk open to bicycles on the other side', function()
        assert.are.equal('implicit_yes', oneway_by_side({ highway = 'secondary', ['cycleway:right'] = 'track', sidewalk = 'both', ['sidewalk:left:bicycle'] = 'yes' }).right)
        assert.are.equal('assumed_no', oneway_by_side({ highway = 'secondary', ['cycleway:right'] = 'track', sidewalk = 'both', ['sidewalk:left:bicycle'] = 'no' }).right)
      end)

      it('is two-way without cycle infrastructure on the other side', function()
        assert.are.equal('assumed_no', oneway_by_side({ highway = 'secondary', ['cycleway:right'] = 'track' }).right)
        assert.are.equal('assumed_no', oneway_by_side({ highway = 'secondary', ['cycleway:left'] = 'no', ['cycleway:right'] = 'track' }).right)
        assert.are.equal('assumed_no', oneway_by_side({ highway = 'secondary', ['cycleway:right'] = 'track', ['cycleway:right:segregated'] = 'no' }).right)
      end)

      it('reads the other side from its category: no cycle infrastructure expected there on a one-way road', function()
        assert.are.equal('assumed_no', oneway_by_side({ highway = 'secondary', oneway = 'yes', cycleway = 'track' }).right)
      end)

      it('keeps an explicit direction', function()
        assert.are.equal('yes', oneway_by_side({ highway = 'secondary', ['cycleway:right'] = 'track', ['cycleway:right:oneway'] = 'yes' }).right)
        assert.are.equal('no', oneway_by_side({ highway = 'secondary', cycleway = 'track', ['cycleway:left:oneway'] = 'no' }).left)
      end)
    end)
  end)

  describe('Sidewalks mapped on the road (`sidewalk:<side>=*`):', function()
    ---@param sidewalk_tags table `sidewalk:right:*` tags without the prefix
    ---@return table|nil the bikelane of the right sidewalk
    local function right_sidewalk(sidewalk_tags)
      local tags = { highway = 'residential', ['sidewalk:right'] = 'lane' }
      for key, value in pairs(sidewalk_tags) do
        tags['sidewalk:right:' .. key] = value
      end
      for _, result in ipairs(run_bikelanes({ tags = tags, id = 1, type = 'way' })) do
        if result._id == 'way/1/sidewalk/right' then return result end
      end
      return nil
    end

    -- https://www.openstreetmap.org/way/828479376
    it('is no bikelane with a physical separation but without bicycle access (Hegemeisterweg)', function()
      local input_object = {
        tags = {
          highway = 'residential',
          bicycle = 'designated',
          bicycle_road = 'yes',
          vehicle = 'destination',
          traffic_sign = 'DE:244.1,1020-30',
          ['sidewalk:left'] = 'no',
          ['sidewalk:right'] = 'lane',
          ['sidewalk:right:separation:left'] = 'bump',
          ['sidewalk:right:surface'] = 'asphalt',
        },
        id = 1,
        type = 'way',
      }
      local result = run_bikelanes(input_object)
      assert.are.equal(#result, 1)
      assert.are.equal(result[1].category, 'bicycleRoad_vehicleDestination')
    end)

    it('is no bikelane with parking on the left but without bicycle access', function()
      assert.are.equal(right_sidewalk({ ['traffic_mode:left'] = 'parking' }), nil)
    end)

    it('is no bikelane with a pedestrian-only sign', function()
      assert.are.equal(right_sidewalk({ traffic_sign = 'DE:239', ['separation:left'] = 'bump' }), nil)
    end)

    it('is no bikelane when the sidewalk is mapped separately', function()
      local result = run_bikelanes({
        tags = { highway = 'residential', ['sidewalk:right'] = 'separate', ['sidewalk:right:bicycle'] = 'yes' },
        id = 1,
        type = 'way',
      })
      assert.are.equal(#result, 0)
    end)

    it('is footwayBicycleYes with bicycle=yes, also with a physical separation', function()
      assert.are.equal(right_sidewalk({ bicycle = 'yes' }).category, 'footwayBicycleYes_adjoining')
      assert.are.equal(right_sidewalk({ bicycle = 'yes', ['separation:left'] = 'bump' }).category, 'footwayBicycleYes_adjoining')
    end)

    it('is footwayBicycleYes with the sign DE:1022-10 only', function()
      assert.are.equal(right_sidewalk({ traffic_sign = 'DE:239,1022-10' }).category, 'footwayBicycleYes_adjoining')
    end)

    it('is footAndCyclewayShared with the sign DE:240 only', function()
      assert.are.equal(right_sidewalk({ traffic_sign = 'DE:240', ['separation:left'] = 'bump' }).category, 'footAndCyclewayShared_adjoining')
    end)

    it('is footAndCyclewayShared with bicycle=designated + foot=designated + segregated=no, not PBL', function()
      local result = right_sidewalk({
        bicycle = 'designated',
        foot = 'designated',
        segregated = 'no',
        ['separation:left'] = 'bump',
      })
      assert.are.equal(result.category, 'footAndCyclewayShared_adjoining')
    end)

    it('is footAndCyclewaySegregated with bicycle=designated + foot=designated + segregated=yes', function()
      local result = right_sidewalk({ bicycle = 'designated', foot = 'designated', segregated = 'yes' })
      assert.are.equal(result.category, 'footAndCyclewaySegregated_adjoining')
    end)

    it('is needsClarification with bicycle=designated only, also with a physical separation', function()
      assert.are.equal(right_sidewalk({ bicycle = 'designated', ['separation:left'] = 'bump' }).category, 'needsClarification')
    end)

    it('compared to a cycleway lane with a physical separation, which is PBL', function()
      local result = run_bikelanes({
        tags = { highway = 'residential', ['cycleway:right'] = 'lane', ['cycleway:right:separation:left'] = 'bump' },
        id = 1,
        type = 'way',
      })
      assert.are.equal(result[1]._id, 'way/1/cycleway/right')
      assert.are.equal(result[1].category, 'cyclewayOnHighwayProtected')
    end)
  end)

end)
