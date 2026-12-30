describe('subtract_time_ranges (subtract_prohibitions)', function()
  local subtract_prohibitions = require('topics.parking.helper.subtract_time_ranges')
  local log = require('topics.helper.log')
  it('subtracts no_parking times from other rules', function()
    local list = {
      'loading (09:00-20:00)',
      'no_parking (14:00-18:00)',
    }
    local result = subtract_prohibitions(list)
    assert.are.equal(#result, 2)
    assert.are.equal(result[1], 'loading (09:00-14:00,18:00-20:00)')
    assert.are.equal(result[2], 'no_parking (14:00-18:00)')
  end)

  it('leaves prohibition entries unchanged', function()
    local list = { 'no_stopping (08:00-18:00)' }
    local result = subtract_prohibitions(list)
    assert.are.equal(#result, 1)
    assert.are.equal(result[1], 'no_stopping (08:00-18:00)')
  end)

  it('leaves entries without parentheses unchanged', function()
    local list = { 'free', 'paid' }
    local result = subtract_prohibitions(list)
    assert.are.same(result, list)
  end)

  it('returns same list for nil or empty', function()
    assert.are.equal(subtract_prohibitions(nil), nil)
    assert.are.same(subtract_prohibitions({}), {})
  end)

  it('does not modify non-prohibition entries that have no time overlap', function()
    local list = {
      'loading (06:00-10:00)',
      'no_parking (14:00-18:00)',
    }
    local result = subtract_prohibitions(list)
    assert.are.equal(result[1], 'loading (06:00-10:00)')
    assert.are.equal(result[2], 'no_parking (14:00-18:00)')
  end)

  it('reads a semicolon in a prohibition as a new rule for its days', function()
    local list = {
      'loading (Mo-Fr 08:00-16:00)',
      'no_stopping (Mo-Fr 12:00-14:00; Tu 09:00-12:00)',
    }
    local result = subtract_prohibitions(list)
    assert.are.equal(result[1], 'loading (Mo,We-Fr 08:00-12:00,14:00-16:00; Tu 08:00-09:00,12:00-16:00)')
  end)

  it('keeps a class whose times the prohibition covers completely, as an exception to it', function()
    local list = {
      'taxi (08:00-20:00)',
      'no_stopping (08:00-20:00)',
    }
    local result = subtract_prohibitions(list)
    assert.are.same(result, list)
  end)

  it('cuts only the time group of a class with more groups', function()
    local result = subtract_prohibitions({ 'time_limited (3 hours) (Mo-Sa 08:00-20:00)', 'no_parking (Mo-Fr 08:00-12:00)' })
    assert.are.equal(result[1], 'time_limited (3 hours) (Mo-Fr 12:00-20:00; Sa 08:00-20:00)')
    result = subtract_prohibitions({ 'time_limited (3 hours) (Mo-Fr 08:00-20:00; Sa 08:00-14:00)', 'no_stopping (Fr 08:00-20:00)' })
    assert.are.equal(result[1], 'time_limited (3 hours) (Mo-Th 08:00-20:00; Sa 08:00-14:00)')
    result = subtract_prohibitions({ 'loading (Mo-Fr 07:00-19:00) (except emergency)', 'no_stopping (Mo-Fr 07:00-09:00)' })
    assert.are.equal(result[1], 'loading (Mo-Fr 09:00-19:00) (except emergency)')
  end)

  it('reads the time group of a prohibition with more groups', function()
    local result = subtract_prohibitions({ 'loading (Mo-Fr 07:00-19:00)', 'no_stopping (Mo-Fr 07:00-09:00) (except taxi)' })
    assert.are.equal(result[1], 'loading (Mo-Fr 09:00-19:00)')
  end)
end)
