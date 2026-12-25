-- Writes the CSVs, builds the file with Bun and reads it back, so writer and loader are tested together.
describe('load_merged_pseudo_tags', function()
  local load_merged_pseudo_tags = require('topics.roads_bikelanes.pseudo_tags.load_merged_pseudo_tags')

  local BUILD_SCRIPT = '/processing/topics/roads_bikelanes/pseudo_tags/buildPseudoTagsFile.ts'
  local HEADERS = {
    mapillary_coverage = 'osm_id,mapillary_coverage\n',
    is_sidepath_estimation = 'osm_id,is_sidepath_estimation,adjoining_road,adjoining_maxspeed\n',
    infravelo_netz = 'osm_id,id_suffix,infravelo_netz\n',
    cycleway_oneway_corrections = 'osm_id\n',
  }

  local directory

  local function write_file(name, content)
    local file = assert(io.open(directory .. '/' .. name, 'wb'))
    file:write(content)
    file:close()
  end

  local function build()
    assert.are.equal(os.execute('bun ' .. BUILD_SCRIPT .. ' ' .. directory .. ' > ' .. directory .. '/log 2>&1'), 0)
  end

  local function build_log()
    local file = assert(io.open(directory .. '/log'))
    local content = file:read('*a')
    file:close()
    return content
  end

  -- `rows`: CSV name → rows without header. The other CSVs have no rows.
  local function lookup_for(rows)
    for name, header in pairs(HEADERS) do write_file(name .. '.csv', header .. (rows[name] or '')) end
    build()
    return load_merged_pseudo_tags(directory)
  end

  before_each(function()
    directory = os.tmpname()
    os.remove(directory)
    os.execute('mkdir ' .. directory)
  end)

  after_each(function() os.execute('rm -r ' .. directory) end)

  it('finds every way, in any order of the CSV, and nothing else', function()
    local lookup = lookup_for({ mapillary_coverage = '789,pano\n123,pano\n99999999999999,pano\n456,regular\n5,\n' })

    assert.are.same(lookup[123], { mapillary_coverage = 'pano' })
    assert.are.same(lookup[456], { mapillary_coverage = 'regular' })
    assert.are.same(lookup[789], { mapillary_coverage = 'pano' })
    assert.are.same(lookup[99999999999999], { mapillary_coverage = 'pano' })
    for _, id in ipairs({ 0, 1, 5, 124, 99999999999998, 999999999999999 }) do assert.is_nil(lookup[id]) end
  end)

  it('reads sidepath rows with and without adjoining road', function()
    local lookup = lookup_for({ is_sidepath_estimation = '11,true,,\n22,true,secondary,50\n33,false,residential,\n44,,,\n' })

    assert.are.same(lookup[11], { is_sidepath_estimation = 'true' })
    assert.are.same(lookup[22], { is_sidepath_estimation = 'true', adjoining_road = 'secondary', adjoining_maxspeed = '50' })
    assert.are.same(lookup[33], { is_sidepath_estimation = 'false', adjoining_road = 'residential' })
    assert.are.same(lookup[44], { is_sidepath_estimation = 'true' })
  end)

  it('reads radnetz_berlin per id suffix and translates V/E/S', function()
    local lookup = lookup_for({ infravelo_netz = '812944114,,V\n4425411,cycleway/left,E\n4425411,cycleway/right,S\n99,,X\n' })

    assert.are.same(lookup[812944114], { radnetz_berlin = { [''] = 'Vorrangnetz' } })
    assert.are.same(lookup[4425411], {
      radnetz_berlin = { ['cycleway/left'] = 'Ergänzungsnetz', ['cycleway/right'] = 'Sonstiges' },
    })
    assert.is_nil(lookup[99])
  end)

  it('merges the tags of all CSVs', function()
    local lookup = lookup_for({
      mapillary_coverage = '7,pano\n',
      is_sidepath_estimation = '7,true,primary,50\n',
      infravelo_netz = '7,,S\n',
      cycleway_oneway_corrections = '7\n8\n',
    })

    assert.are.same(lookup[7], {
      mapillary_coverage = 'pano',
      is_sidepath_estimation = 'true',
      adjoining_road = 'primary',
      adjoining_maxspeed = '50',
      radnetz_berlin = { [''] = 'Sonstiges' },
      cycleway_oneway_correction = true,
    })
    assert.are.same(lookup[8], { cycleway_oneway_correction = true })
  end)

  it('reads quoted fields and Windows line ends', function()
    write_file('mapillary_coverage.csv', '"osm_id","mapillary_coverage"\r\n"1","pa""n,o"\r\n,"pano"\r\n2,"regular"\r\n')
    build()
    local lookup = load_merged_pseudo_tags(directory)

    assert.are.same(lookup[1], { mapillary_coverage = 'pa"n,o' })
    assert.are.same(lookup[2], { mapillary_coverage = 'regular' })
  end)

  it('logs a missing, empty or broken CSV and goes on without its tags', function()
    write_file('is_sidepath_estimation.csv', '')
    write_file('infravelo_netz.csv', HEADERS.infravelo_netz .. '1,,V\n2,cycle')
    write_file('cycleway_oneway_corrections.csv', '<html>Not found</html>\n')
    build()
    local lookup = load_merged_pseudo_tags(directory)

    assert.is_nil(lookup[1])
    for name in pairs(HEADERS) do assert.is_truthy(build_log():find('ERROR: Continuing without ' .. directory .. '/' .. name, 1, true)) end

    write_file('mapillary_coverage.csv', HEADERS.mapillary_coverage .. '1,pano\n')
    build()
    assert.are.same(load_merged_pseudo_tags(directory)[1], { mapillary_coverage = 'pano' })
  end)

  it('stops when the file is missing or incomplete', function()
    local function assert_stops(content, reason)
      if content then write_file('pseudo_tags.bin', content) end
      local ok, message = pcall(load_merged_pseudo_tags, directory)
      assert.is_false(ok)
      assert.is_truthy(message:find(reason, 1, true))
    end

    assert_stops(nil, 'No such file or directory')

    lookup_for({ mapillary_coverage = '1,pano\n' })
    local file = assert(io.open(directory .. '/pseudo_tags.bin', 'rb'))
    local content = file:read('*a')
    file:close()

    assert_stops('', 'is incomplete')
    assert_stops(content:sub(1, -2), 'is incomplete')
    assert_stops(content:sub(1, 20), 'is incomplete')
  end)
end)
