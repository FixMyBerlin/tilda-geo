require('topics.helper.osm2pgsql')
local ACCESS = require('topics.roads_bikelanes.helper.access_restriction')
local build_public_tags = require('topics.roads_bikelanes.routing_infra.build_public_tags')
local build_segments = require('topics.roads_bikelanes.routing_infra.build_segments')
local inclusion_rules = require('topics.roads_bikelanes.routing_infra.inclusion_rules')
local resolve_motor_road_context = require('topics.roads_bikelanes.routing_infra.resolve_motor_road_context')
local result_tags = require('topics.roads_bikelanes.helper.result_tags')

describe('build_public_tags', function()
  local line_geom = {}
  function line_geom:reverse()
    return self
  end

  -- Runs one OSM way through the same steps as `roads_bikelanes_routing_infra`.
  ---@param object_tags table
  ---@param cycleways table[]|nil
  ---@return table[]
  local function public_rows(object_tags, cycleways)
    object_tags._type = 'way'
    object_tags._id = 42
    object_tags._length = 100
    local context = {
      id = 'way/42',
      object_tags = object_tags,
      object_geom = line_geom,
      cycleways = cycleways or {},
      access = ACCESS.IN_ALL_TABLES,
      shared_result_tags = result_tags(object_tags),
    }

    local rows = {}
    for _, segment in ipairs(build_segments(context)) do
      if not inclusion_rules.cycling_prohibited_road(segment.tags) then
        local motor_context = resolve_motor_road_context(segment, context)
        table.insert(rows, build_public_tags(segment, motor_context, context))
      end
    end
    return rows
  end

  ---@param rows table[]
  ---@param source_table string
  ---@return table
  local function row_of(rows, source_table)
    for _, row in ipairs(rows) do
      if row.source_table == source_table then
        return row
      end
    end
    error('no row for ' .. source_table)
  end

  describe('carriageway edges', function()
    it('publishes the sanitized width, not the OSM value', function()
      local row = row_of(public_rows({ highway = 'residential', width = '3 m' }), 'roads')
      assert.are.equal(row.width, 3)
    end)

    it('publishes no width when the sanitizer cannot read the OSM value', function()
      local row = row_of(public_rows({ highway = 'residential', width = '5,7' }), 'roads')
      assert.is_nil(row.width)
    end)

    it('publishes the sanitized surface, not the OSM value', function()
      local row = row_of(public_rows({ highway = 'residential', surface = 'dirt' }), 'roads')
      assert.are.equal(row.surface, 'ground')
    end)

    it('publishes the smoothness derived from surface like roads does', function()
      local object_tags = { highway = 'residential', surface = 'asphalt' }
      local row = row_of(public_rows(object_tags), 'roads')
      assert.are.equal(row.smoothness, result_tags(object_tags).smoothness)
      assert.is_not_nil(row.smoothness)
    end)

    it('publishes the sanitized tunnel value', function()
      local row = row_of(public_rows({ highway = 'primary', tunnel = 'yes' }), 'roads')
      assert.are.equal(row.tunnel, 'yes')
    end)

    it('publishes no tunnel when the road is not a tunnel', function()
      local row = row_of(public_rows({ highway = 'primary', tunnel = 'no' }), 'roads')
      assert.is_nil(row.tunnel)
    end)

    it('publishes dual_carriageway for one carriageway of a road with separated directions', function()
      local row = row_of(public_rows({ highway = 'primary', oneway = 'yes', dual_carriageway = 'yes' }), 'roads')
      assert.are.equal(row.dual_carriageway, 'yes')
    end)

    it('publishes no dual_carriageway for a plain oneway road', function()
      local row = row_of(public_rows({ highway = 'primary', oneway = 'yes' }), 'roads')
      assert.is_nil(row.dual_carriageway)
    end)

    it('publishes roundabout for junction=roundabout and junction=circular', function()
      local roundabout = row_of(public_rows({ highway = 'primary', junction = 'roundabout' }), 'roads')
      local circular = row_of(public_rows({ highway = 'primary', junction = 'circular' }), 'roads')
      assert.are.equal(roundabout.roundabout, 'yes')
      assert.are.equal(circular.roundabout, 'yes')
    end)

    it('publishes no roundabout for other junctions', function()
      local row = row_of(public_rows({ highway = 'primary', junction = 'intersection' }), 'roads')
      assert.is_nil(row.roundabout)
    end)
  end)

  describe('path edges', function()
    it('publishes sanitized width and surface', function()
      local row = row_of(public_rows({ highway = 'path', width = '100 cm', surface = 'mud' }), 'roadsPathClasses')
      assert.are.equal(row.width, 1)
      assert.are.equal(row.surface, 'ground')
    end)
  end)

  describe('informal', function()
    it('publishes informal=yes on a path edge', function()
      local row = row_of(public_rows({ highway = 'path', informal = 'yes' }), 'roadsPathClasses')
      assert.are.equal(row.informal, 'yes')
    end)

    it('publishes no informal when the way has none', function()
      local row = row_of(public_rows({ highway = 'path' }), 'roadsPathClasses')
      assert.is_nil(row.informal)
    end)
  end)

  describe('lifecycle', function()
    it('publishes lifecycle on carriageway and path edges', function()
      local road = row_of(public_rows({ highway = 'residential', lifecycle = 'construction' }), 'roads')
      local path = row_of(public_rows({ highway = 'path', lifecycle = 'blocked' }), 'roadsPathClasses')
      assert.are.equal(road.lifecycle, 'construction')
      assert.are.equal(path.lifecycle, 'blocked')
    end)

    it('publishes no lifecycle for an open road or an unknown value', function()
      assert.is_nil(row_of(public_rows({ highway = 'residential' }), 'roads').lifecycle)
      assert.is_nil(row_of(public_rows({ highway = 'residential', lifecycle = 'foo' }), 'roads').lifecycle)
    end)

    it('publishes the value of the lane, not of the road', function()
      local lane = {
        _id = 'way/42/cycleway/right', _side = 'right', _infrastructureExists = true,
        category = 'cyclewayOnHighway_advisory', oneway = 'implicit_yes', lifecycle = 'temporary',
      }
      local rows = public_rows({ highway = 'residential' }, { lane })
      assert.are.equal(row_of(rows, 'bikelanes').lifecycle, 'temporary')
      assert.is_nil(row_of(rows, 'roads').lifecycle)
    end)
  end)

  describe('bikelane edges', function()
    local object_tags = { highway = 'residential', width = '12 m', surface = 'asphalt' }
    local lane = {
      _id = 'way/42/cycleway/right',
      _side = 'right',
      _infrastructureExists = true,
      category = 'cyclewayOnHighway_advisory',
      oneway = 'implicit_yes',
      prefix = 'cycleway',
      parent_road = 'residential',
      offset = -6,
      width = 1.5,
      surface = 'paving_stones',
      smoothness = 'good',
    }

    it('publishes the values of the lane, not of the road', function()
      local row = row_of(public_rows(object_tags, { lane }), 'bikelanes')
      assert.are.equal(row.width, 1.5)
      assert.are.equal(row.surface, 'paving_stones')
      assert.are.equal(row.smoothness, 'good')
      assert.are.equal(row.prefix, 'cycleway')
      assert.are.equal(row.parent_road, 'residential')
      assert.are.equal(row.offset, -6)
      assert.are.equal(row.oneway, 'yes')
    end)

    it('keeps the lane of a motorroad and drops its carriageway', function()
      local rows = public_rows({ highway = 'primary', motorroad = 'yes', ['cycleway:right'] = 'track' }, { lane })
      assert.are.equal(#rows, 1)
      assert.are.equal(rows[1].source_table, 'bikelanes')
    end)
  end)

  describe('raw OSM tags', function()
    local RAW = 'raw osm value'
    -- `name` is a free text in `roads` too: `safe_string` cleans it and keeps the text.
    local raw_keys = {
      'access_bicycle', 'adjoining_maxspeed', 'adjoining_road', 'category', 'length', 'maxspeed', 'offset',
      'oneway', 'oneway_motor', 'parent_id', 'prefix', 'road', 'side', 'smoothness', 'source_id', 'source_table',
      'surface', 'width', 'informal', 'lifecycle',
    }

    local function way_with_raw_tags(highway)
      local object_tags = { highway = highway }
      for _, key in ipairs(raw_keys) do
        object_tags[key] = RAW
      end
      return object_tags
    end

    local function assert_only_sanitized_values(row)
      for key, value in pairs(row) do
        assert.are_not.equal(value, RAW, key)
      end
    end

    it('never reach a carriageway row', function()
      local object_tags = way_with_raw_tags('residential')
      object_tags.parent_road = RAW
      assert_only_sanitized_values(row_of(public_rows(object_tags), 'roads'))
    end)

    it('never reach a path row', function()
      assert_only_sanitized_values(row_of(public_rows(way_with_raw_tags('path')), 'roadsPathClasses'))
    end)
  end)

  it('publishes a width the export can cast to numeric for every OSM variant', function()
    local variants = {
      '3', '2.5', '3 m', '3m', '100 cm', '1.5 km', '5,7', '0,5', '0.5;1', '2-3', '< 0.5', 'ca. 3',
      'narrow', '3 Meter', '6\'', '3..5', '-', '',
    }
    for _, width in ipairs(variants) do
      local row = row_of(public_rows({ highway = 'residential', width = width }), 'roads')
      assert.is_true(row.width == nil or type(row.width) == 'number', width)
    end
  end)
end)
