describe('bicycleParking result_tags', function()
  local osm2pgsql = require('topics.helper.osm2pgsql')
  local result_tags = require('topics.bicycleParking.helper.result_tags')

  it('has no osm_* keys', function()
    local cleaned_tags = result_tags({
      amenity = 'bicycle_parking',
      capacity = '60',
      ['capacity:cargo_bike'] = '05',
    })

    for key in pairs(cleaned_tags) do
      assert.is_nil(key:match('^osm_'), 'unexpected key ' .. key)
    end
  end)

  it('reports non-numeric capacities as rejected', function()
    local cleaned_tags, rejected = result_tags({
      amenity = 'bicycle_parking',
      capacity = 'ca. 60',
      ['capacity:cargo_bike'] = 'unknown',
    })

    assert.is_nil(cleaned_tags.capacity)
    assert.are.equal(rejected.capacity, 'ca. 60')
    assert.are.equal(rejected['capacity:cargo_bike'], 'unknown')
  end)

  it('reports nothing for numeric capacities', function()
    local _, rejected = result_tags({
      amenity = 'bicycle_parking',
      capacity = '10',
      ['capacity:cargo_bike'] = '2',
    })

    assert.is_nil(rejected.capacity)
    assert.is_nil(rejected['capacity:cargo_bike'])
  end)

  it('has no capacity:* keys and no kind or capacity (set per part)', function()
    local cleaned_tags = result_tags({
      amenity = 'bicycle_parking',
      capacity = '10',
      ['capacity:cargo_bike'] = '2',
    })

    assert.is_nil(cleaned_tags.kind)
    assert.is_nil(cleaned_tags.capacity)
    for key in pairs(cleaned_tags) do
      assert.is_nil(key:match('^capacity:'), 'unexpected key ' .. key)
    end
  end)

  it('reads position from <amenity>:position', function()
    local cleaned_tags = result_tags({
      amenity = 'small_electric_vehicle_parking',
      ['small_electric_vehicle_parking:position'] = 'shoulder',
    })

    assert.are.equal(cleaned_tags.position, 'shoulder')
  end)

  it('reads position from bicycle_parking:position before position', function()
    local cleaned_tags = result_tags({
      amenity = 'bicycle_parking',
      ['bicycle_parking:position'] = 'lane',
      position = 'sidewalk',
    })

    assert.are.equal(cleaned_tags.position, 'lane')
  end)

  it('keeps cargo_bike=designated as access_cargo_bike', function()
    local cleaned_tags = result_tags({
      amenity = 'bicycle_parking',
      cargo_bike = 'designated',
    })

    assert.are.equal(cleaned_tags.access_cargo_bike, 'designated')
  end)

  it('keeps the rental station type as rental_type', function()
    local cleaned_tags = result_tags({
      amenity = 'bicycle_rental',
      bicycle_rental = 'docking_station',
      network = 'nextbike',
    })

    assert.are.equal(cleaned_tags.rental_type, 'docking_station')
    assert.are.equal(cleaned_tags.network, 'nextbike')
  end)

  it('publishes nil and records the OSM key for unknown values', function()
    local cleaned_tags, rejected = result_tags({
      amenity = 'bicycle_parking',
      cargo_bike = 'maybe',
      bicycle_parking = 'invented',
      ['bicycle_parking:position'] = 'moon',
      covered = 'sometimes',
    })

    assert.is_nil(cleaned_tags.access_cargo_bike)
    assert.is_nil(cleaned_tags.stand_type)
    assert.is_nil(cleaned_tags.position)
    assert.is_nil(cleaned_tags.covered)
    assert.are.equal(rejected.cargo_bike, 'maybe')
    assert.are.equal(rejected.bicycle_parking, 'invented')
    assert.are.equal(rejected['bicycle_parking:position'], 'moon')
    assert.are.equal(rejected.covered, 'sometimes')
  end)

  it('uses implicit_no for missing covered and fee', function()
    local cleaned_tags = result_tags({ amenity = 'bicycle_parking' })

    assert.are.equal(cleaned_tags.covered, 'implicit_no')
    assert.are.equal(cleaned_tags.fee, 'implicit_no')
  end)
end)
