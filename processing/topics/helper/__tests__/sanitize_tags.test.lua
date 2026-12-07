require('topics.helper.osm2pgsql')
local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

describe('sanitize_tags', function()
  describe('safe_string', function()
    it('keeps apostrophes and quotes', function()
      local input = [[L'Etoile "Nord"]]
      assert.are.equal(SANITIZE_TAGS.safe_string(input), input)
    end)
  end)

  describe('mapillary_ids', function()
    it('joins ids from several values, sorted and without duplicates', function()
      assert.are.equal('111;222;333', SANITIZE_TAGS.mapillary_ids({ '333;111', nil, '222', '111' }))
      assert.are.equal('123', SANITIZE_TAGS.mapillary_ids({ '123 ' }))
    end)

    it('drops other values and records them as tagging errors', function()
      local rejected = {}
      assert.are.equal('123', SANITIZE_TAGS.mapillary_ids({ 'https://www.mapillary.com/app/?pKey=912972068485693;123' }, 'mapillary', rejected))
      assert.are.equal('https://www.mapillary.com/app/?pKey=912972068485693', rejected.mapillary)
      assert.is_nil(SANITIZE_TAGS.mapillary_ids({ 'Zl9LEvKhLjcl5JmR89HeKl' }, 'mapillary'))
    end)
  end)

  describe('lifecycle', function()
    it('publishes the values our transformations write', function()
      assert.are.equal('construction_no_access', SANITIZE_TAGS.lifecycle({ lifecycle = 'construction_no_access' }))
    end)

    it('drops other values and records them', function()
      local rejected = {}
      assert.is_nil(SANITIZE_TAGS.lifecycle({ lifecycle = 'proposed' }, rejected))
      assert.are.equal('proposed', rejected.lifecycle)
    end)
  end)

  describe('oneway_road and oneway_bicycle', function()
    it('publishes `-1` as `yes`, without the direction', function()
      assert.are.equal('yes', SANITIZE_TAGS.oneway_road({ oneway = '-1' }))
      assert.are.equal('yes_dual_carriageway', SANITIZE_TAGS.oneway_road({ oneway = '-1', dual_carriageway = 'yes' }))
      assert.are.equal('yes', SANITIZE_TAGS.oneway_bicycle({ ['oneway:bicycle'] = '-1' }))
    end)
  end)

  describe('access', function()
    it('allows destination', function()
      assert.are.equal(SANITIZE_TAGS.access({ access = 'destination' }), 'destination')
    end)

    it('maps construction to private', function()
      assert.are.equal(SANITIZE_TAGS.access({ access = 'construction' }), 'private')
    end)
  end)

  describe('tunnel', function()
    it('keeps yes', function()
      assert.are.equal(SANITIZE_TAGS.tunnel({ tunnel = 'yes' }), 'yes')
    end)

    it('treats building passages as tunnels', function()
      assert.are.equal(SANITIZE_TAGS.tunnel({ tunnel = 'building_passage' }), 'yes')
    end)

    it('drops no', function()
      assert.is_nil(SANITIZE_TAGS.tunnel({ tunnel = 'no' }))
    end)
  end)

  describe('covered_or_indoor', function()
    it('treats arcades as covered', function()
      assert.are.equal(SANITIZE_TAGS.covered_or_indoor({ covered = 'arcade' }), 'covered')
    end)

    it('keeps a full cover', function()
      assert.are.equal(SANITIZE_TAGS.covered_or_indoor({ covered = 'yes' }), 'covered')
    end)
  end)

  describe('informal', function()
    it('drops unknown', function()
      assert.is_nil(SANITIZE_TAGS.informal({ informal = 'unknown' }))
    end)
    it('keeps yes', function()
      assert.are.equal(SANITIZE_TAGS.informal({ informal = 'yes' }), 'yes')
    end)
  end)

  describe('allowlist', function()
    local covered = SANITIZE_TAGS.allowlist({ key = 'covered', allowed = { 'yes', 'partial' }, ignored = { 'no' } })

    it('returns an allowed value and records nothing', function()
      local rejected = {}
      assert.are.equal('yes', covered({ covered = 'yes' }, rejected))
      assert.are.same({}, rejected)
    end)

    it('returns nil for a missing key and records nothing', function()
      local rejected = {}
      assert.is_nil(covered({}, rejected))
      assert.are.same({}, rejected)
    end)

    it('drops an ignored value and records nothing', function()
      local rejected = {}
      assert.is_nil(covered({ covered = 'no' }, rejected))
      assert.are.same({}, rejected)
    end)

    it('drops an unknown value and records its raw value under the key', function()
      local rejected = {}
      assert.is_nil(covered({ covered = 'maybe' }, rejected))
      assert.are.same({ covered = 'maybe' }, rejected)
    end)

    it('drops an unknown value without recording when no table is given', function()
      assert.is_nil(covered({ covered = 'maybe' }))
    end)
  end)

  describe('allowlist with keys and aliases', function()
    local separation = SANITIZE_TAGS.allowlist({ keys = { 'separation:left', 'separation:both' }, allowed = { 'kerb' }, aliases = { lane_separator = 'bump' } })

    it('reads the first key with a value and records the key it read', function()
      local rejected = {}
      assert.is_nil(separation({ ['separation:both'] = 'wall' }, rejected))
      assert.are.same({ ['separation:both'] = 'wall' }, rejected)
    end)

    it('publishes an alias as given', function()
      assert.are.equal('bump', separation({ ['separation:left'] = 'lane_separator', ['separation:both'] = 'kerb' }))
    end)
  end)

  describe('surface', function()
    it('splits sett by sett:length and records unknown values', function()
      local rejected = {}
      assert.are.equal('small_sett', SANITIZE_TAGS.surface({ surface = 'sett', ['sett:length'] = '0.1' }, rejected))
      assert.are.equal('ground', SANITIZE_TAGS.surface({ surface = 'mud' }, rejected))
      assert.is_nil(SANITIZE_TAGS.surface({ surface = 'snow' }, rejected))
      assert.is_nil(SANITIZE_TAGS.surface({ surface = 'lava' }, rejected))
      assert.are.same({ surface = 'lava' }, rejected)
    end)
  end)
end)
