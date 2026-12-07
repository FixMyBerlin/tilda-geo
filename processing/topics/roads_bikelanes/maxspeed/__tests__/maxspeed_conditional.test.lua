describe('maxspeed_conditional', function()
  local maxspeed_conditional = require('topics.roads_bikelanes.maxspeed.maxspeed_conditional')

  ---@param day number|nil
  ---@param second number|nil
  ---@param category string|nil
  ---@param direction string|nil
  local function result(day, second, category, direction)
    return {
      maxspeed = day,
      maxspeed_conditional = second,
      maxspeed_conditional_category = category,
      maxspeed_conditional_direction = direction,
    }
  end

  ---@param tags OsmTags
  ---@param base number|nil
  local function read(tags, base)
    local r = maxspeed_conditional(tags, base)
    r.invalid_tags = nil
    r.day_from_rule = nil
    r.maxspeed_details = nil
    return r
  end

  ---@param tags OsmTags
  ---@param base number|nil
  local function details(tags, base)
    return maxspeed_conditional(tags, base).maxspeed_details
  end

  ---@param value string
  ---@param base number|nil
  local function conditional(value, base)
    return read({ ['maxspeed:conditional'] = value }, base == nil and 50 or base)
  end

  it('gives no second speed without a conditional tag', function()
    assert.are.same(result(50, nil, nil, nil), read({ maxspeed = '50' }, 50))
  end)

  describe('night', function()
    it('keeps the day speed and adds the night speed', function()
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (22:00-06:00)'))
      assert.are.same(result(50, 30, 'night'), conditional('30@(22:00-06:00)'))
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (00:00-06:00,22:00-24:00)'))
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (20:00-06:00)'))
    end)

    it('counts evening to morning as night, even when it reaches into the day window', function()
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (22:00-08:00)'))
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (04:00-08:00)'))
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (18:00-21:00)'))
    end)

    it('reads no limit at night', function()
      assert.are.same(result(120, nil, 'night'), conditional('none @ (22:00-06:00)', 120))
    end)

    it('reads maxspeed=none as no limit outside the rule', function()
      assert.are.same(result(130, nil, 'night'), read({ maxspeed = 'none', ['maxspeed:conditional'] = '130 @ (06:00-20:00)' }, nil))
    end)

    it('reads no limit during the day', function()
      assert.are.same(result('none', 120, 'night'), conditional('none @ (06:00-20:00)', 120))
    end)

    it('drops a night rule with the speed of the day', function()
      assert.are.same(result(30, nil, nil, nil), conditional('30 @ (22:00-06:00)', 30))
    end)
  end)

  describe('day', function()
    it('makes a workday rule the day speed and the old speed the other one', function()
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo-Fr 07:00-17:00)'))
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (mo-fr 6:00-18:00)'))
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo - Fr 06:00 - 18:00)'))
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo-Fr 07:30-18:00; PH off; SH off)'))
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo-Fr 07:00-14:00)'))
    end)

    it('applies a rule without weekdays on weekends too', function()
      assert.are.same(result(30, 50, 'night'), conditional('30 @ (06:00-22:00)'))
      assert.are.same(result(30, 50, 'night'), conditional('30 @ (07:00-18:00)'))
    end)

    it('counts Mo-Sa as workdays only', function()
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo-Sa 06:00-22:00)'))
    end)

    it('keeps a whole-day weekend rule off the nights of the week', function()
      assert.are.same(result(50, 30, 'weekend'), conditional('30 @ (Sa-So; PH)'))
      assert.are.same(result(50, 30, 'weekend'), conditional('30 @ (Sa 08:00-14:00)'))
    end)

    it('leaves out the days marked off', function()
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (07:00-17:00; Sa,Su off)'))
      assert.are.same(result(30, 50, 'night_and_weekend'), conditional('30 @ (Mo-Su 07:00-17:00; Sa,Su off)'))
    end)

    it('reads a rule for weekend nights only as other', function()
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (Sa 22:00-06:00)'))
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (PH off)'))
    end)

    it('reads a rule for weekends only', function()
      assert.are.same(result(50, 30, 'weekend'), conditional('30 @ (Sa,Su 06:00-22:00)'))
    end)

    it('reads a higher speed at day and a lower one at night', function()
      assert.are.same(result(50, 30, 'night'), conditional('50 @ (06:00-20:00)', 30))
    end)

    it('reads a rule for nights and weekends as the other speed', function()
      assert.are.same(
        result(30, 50, 'night_and_weekend'),
        conditional('50 @ (Mo-Fr 00:00-07:30,16:30-24:00; Sa,Su,PH)', 30)
      )
    end)

    it('takes the night of a whole-day rule', function()
      assert.are.same(result(30, nil, nil, nil), conditional('30 @ (00:00-24:00)'))
    end)

    it('works without a speed from maxspeed', function()
      assert.are.same(result(30, nil, nil, nil), read({ ['maxspeed:conditional'] = '30 @ (06:00-22:00)' }, nil))
      assert.are.same(result(nil, 30, 'night'), read({ ['maxspeed:conditional'] = '30 @ (22:00-06:00)' }, nil))
    end)

    it('takes the lower speed of two rules for the same time', function()
      assert.are.same(result(30, 50, 'night'), conditional('40 @ (06:00-20:00); 30 @ (07:00-18:00)'))
    end)
  end)

  describe('other conditions', function()
    it('reads weather as the other speed', function()
      assert.are.same(result(120, 80, 'weather'), conditional('80 @ wet', 120))
      assert.are.same(result(50, 30, 'weather'), conditional('30 @ wet,snow'))
    end)

    it('drops a weather rule with the speed of the day', function()
      assert.are.same(result(30, nil, nil, nil), conditional('30 @ wet', 30))
    end)

    it('reads vehicles as the other speed', function()
      assert.are.same(result(80, 60, 'vehicle'), conditional('60 @ (weight>7.5)', 80))
      assert.are.same(result(50, 30, 'vehicle'), conditional('30 @ (maxweight > 7.5)'))
      assert.are.same(result(50, 30, 'vehicle'), conditional('30 @ hazmat'))
    end)

    it('keeps the day speed with short rules during the day', function()
      assert.are.same(result(50, 30, 'day'), conditional('30 @ (Mo-Fr 07:00-08:00, 13:00-15:00)'))
      assert.are.same(result(50, 30, 'day'), conditional('30 @ (Mo-Fr 06:00-08:00,13:00-14:00)'))
    end)

    it('counts the short day per workday', function()
      assert.are.same(result(50, 30, 'day'), conditional('30 @ (Mo 07:00-12:00; Tu 07:00-12:00)'))
      assert.are.same(result(50, 30, 'day'), conditional('30 @ (Mo-Fr 07:00-12:00,08:00-11:00)'))
    end)

    it('keeps the night and weekend of a rule with a short day', function()
      assert.are.same(result(80, 50, 'night'), conditional('50@(06:00-10:00,18:00-22:00)', 80))
      assert.are.same(
        result(30, 50, 'night_and_weekend'),
        conditional('50 @ (Mo-Fr 00:00-07:00,14:00-24:00; Sa,Su 00:00-24:00)', 30)
      )
    end)

    it('prefers a night rule over a short day rule', function()
      assert.are.same(result(50, 30, 'night'), conditional('30 @ (22:00-06:00); 30 @ (Mo-Fr 07:00-08:00)'))
    end)

    it('reads date ranges as other', function()
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (2024 Jul 08-2024 Dec 20 00:00-24:00)'))
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (Nov 01-15)'))
    end)

    it('reads open ends and sunrise as other', function()
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (20:00+)'))
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (22:00-sunrise)'))
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (sunset-sunrise)'))
    end)

    it('reads vehicle limits with decimals', function()
      assert.are.same(result(80, 60, 'vehicle'), conditional('60 @ (weight>7.25)', 80))
      assert.are.same(result(80, 60, 'vehicle'), conditional('60 @ (weight > 7.25)', 80))
      assert.are.same(result(80, 60, 'vehicle'), conditional('60 @ (length>12.50)', 80))
    end)

    it('prefers a time rule over weather', function()
      assert.are.same(result(120, 100, 'night'), conditional('80 @ wet; 100 @ (22:00-06:00)', 120))
    end)

    it('reads walk as walking speed', function()
      assert.are.same(result(7, 30, 'night_and_weekend'), conditional('walk @ (Mo-Fr 10:00-19:00)', 30))
    end)
  end)

  describe('invalid values', function()
    it('marks a value it can not read as invalid and returns it for the error log', function()
      local value = '30 @ (Mo-Fr 06:00-18:00'
      assert.are.same(
        { maxspeed_conditional_category = 'invalid', invalid_tags = { ['maxspeed:conditional'] = value } },
        maxspeed_conditional({ ['maxspeed:conditional'] = value }, 50)
      )
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('signals @ (22:00-06:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('0x1E @ (22:00-06:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('1e9 @ (wet)'))
    end)

    it('marks times and weekdays it can not read as invalid', function()
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mo-Thu 07:00-17:00; Fr 07:00-16:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mo-Fa 07:00-14:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mo-Fr 07-17)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mo-Fr 06:00-17:030)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mo-Fr 07.00-17.00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Mon-Fri 07:00-17:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (Thu 07:00-17:00)'))
      assert.are.same(result(nil, nil, 'invalid', nil), conditional('30 @ (mo-thu 07:00-17:00)'))
      assert.are.same(result(50, 30, 'other'), conditional('30 @ (2025-08-04 - 2026-12-13)'))
    end)

    it('uses the readable rules of a value and still reports it', function()
      local r = maxspeed_conditional({ ['maxspeed:conditional'] = '30 @ (22:00-06:00); 40 @ (Mo-Fr 07-17)' }, 50)
      assert.are.equal(30, r.maxspeed_conditional)
      assert.are.equal('night', r.maxspeed_conditional_category)
      assert.are.same({ ['maxspeed:conditional'] = '30 @ (22:00-06:00); 40 @ (Mo-Fr 07-17)' }, r.invalid_tags)
    end)

    it('uses a readable key and still reports the broken one', function()
      local r = maxspeed_conditional({
        ['maxspeed:conditional'] = '30 @ (22:00-06:00',
        ['maxspeed:forward:conditional'] = '30 @ (22:00-06:00)',
      }, 50)
      assert.are.equal(30, r.maxspeed_conditional)
      assert.are.equal('forward', r.maxspeed_conditional_direction)
      assert.are.same({ ['maxspeed:conditional'] = '30 @ (22:00-06:00' }, r.invalid_tags)
    end)
  end)

  describe('direction', function()
    it('reads a night rule for one direction', function()
      assert.are.same(
        result(50, 30, 'night', 'backward'),
        read({ ['maxspeed:backward:conditional'] = '30 @ (22:00-06:00)' }, 50)
      )
    end)

    it('keeps the faster day speed and names the direction of the slower one', function()
      assert.are.same(
        result(50, 30, 'day', 'forward'),
        read({ ['maxspeed:forward:conditional'] = '30 @ (Mo-Fr 06:00-18:00)' }, 50)
      )
    end)

    it('leaves the direction empty when both directions have the same rule', function()
      assert.are.same(
        result(30, 50, 'night_and_weekend'),
        read({
          ['maxspeed:forward:conditional'] = '30 @ (Mo-Fr 06:00-18:00)',
          ['maxspeed:backward:conditional'] = '30 @ (Mo-Fr 07:00-17:00)',
        }, 50)
      )
    end)

    it('starts each direction from its own maxspeed', function()
      assert.are.same(
        result(50, 30, 'night', 'backward'),
        read({
          ['maxspeed:forward'] = '30',
          ['maxspeed:backward'] = '50',
          ['maxspeed:conditional'] = '30 @ (22:00-06:00)',
        }, 50)
      )
    end)
  end)

  it('starts a direction without its own maxspeed from maxspeed', function()
    assert.are.same(
      result(50, 30, 'night', 'forward'),
      read({ maxspeed = '30', ['maxspeed:forward'] = '50', ['maxspeed:conditional'] = '30 @ (22:00-06:00)' }, 50)
    )
  end)

  it('ignores vehicle-specific keys', function()
    assert.are.same(result(50, nil, nil, nil), read({ ['maxspeed:hgv:conditional'] = '30 @ (22:00-06:00)' }, 50))
  end)

  describe('a direction that is always slower', function()
    it('gives the slower direction as the second speed', function()
      assert.are.same(
        result(50, 30, 'direction', 'forward'),
        read({ ['maxspeed:forward'] = '30', ['maxspeed:backward'] = '50' }, 50)
      )
      assert.are.same(
        result(100, 70, 'direction', 'backward'),
        read({ maxspeed = '100', ['maxspeed:backward'] = '70' }, 100)
      )
    end)

    it('prefers a time rule', function()
      assert.are.same(
        result(50, 30, 'night', 'backward'),
        read({ ['maxspeed:forward'] = '30', ['maxspeed:backward'] = '50', ['maxspeed:conditional'] = '30 @ (22:00-06:00)' }, 50)
      )
    end)

    it('gives no second speed when both directions have the same speed', function()
      assert.are.same(result(50, nil, nil, nil), read({ ['maxspeed:forward'] = '50', ['maxspeed:backward'] = '50' }, 50))
    end)
  end)

  describe('maxspeed_details', function()
    it('starts with the speed of maxspeed and lists each rule', function()
      assert.are.same(
        '50;30 (Mo-Fr 07:00-17:00);40 (wet)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (mo-fr 7:00-17:00); 40 @ wet' }, 50)
      )
    end)

    it('lists the speeds of both directions, also without a conditional key', function()
      assert.are.same('forward 70;backward 50', details({ ['maxspeed:forward'] = '70', ['maxspeed:backward'] = '50' }, 70))
      assert.are.same(
        '50;backward 30 (Mo-Fr 07:00-17:00)',
        details({ maxspeed = '50', ['maxspeed:backward:conditional'] = '30 @ (Mo-Fr 07:00-17:00)' }, 50)
      )
    end)

    it('keeps the rules of a condition apart', function()
      assert.are.same(
        '50;30 (Mo-Fr 07:00-17:00; Sa 08:00-12:00)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (Mo-Fr: 07:00-17:00 ;Sa 08:00-12:00)' }, 50)
      )
      assert.are.same(
        '50;30 (Mo-Fr 06:00-08:00,13:00-16:00)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (Mo-Fr 06:00-08:00, 13:00-16:00)' }, 50)
      )
      assert.are.same(
        '50;30 (Mo-Fr 07:00-09:00, We 14:00-16:00)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (Mo-Fr 07:00-09:00,We 14:00-16:00)' }, 50)
      )
    end)

    it('lists a rule without a speed from maxspeed', function()
      assert.are.same('60 (19:00-06:00)', details({ ['maxspeed:conditional'] = '60 @ (19:00-06:00)' }, nil))
    end)

    it('keeps none and vehicle limits', function()
      assert.are.same(
        'none;80 (22:00-06:00);60 (weight > 7.5)',
        details({ maxspeed = 'none', ['maxspeed:conditional'] = '80 @ (22:00-06:00); 60 @ (weight>7.5)' }, nil)
      )
    end)

    it('publishes only known atoms', function()
      assert.are.same(
        '50;30 (other_condition)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ "<b>roadworks</b>"' }, 50)
      )
      assert.are.same('50;30 (other_condition)', details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ obstruction' }, 50))
    end)

    it('leaves out unreadable rules', function()
      assert.are.same(
        '50;30 (22:00-06:00)',
        details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (22:00-06:00); 30 @ (Mo-Fr 07-17)' }, 50)
      )
      assert.is_nil(details({ maxspeed = '50', ['maxspeed:conditional'] = '30 @ (Mo-Fr 07-17)' }, 50))
    end)

    it('is empty for a road with one speed', function()
      assert.is_nil(details({ maxspeed = '50' }, 50))
      assert.is_nil(details({ ['maxspeed:forward'] = '50', ['maxspeed:backward'] = '50' }, 50))
    end)
  end)
end)
