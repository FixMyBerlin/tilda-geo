local is_valid_conditional_value = require('topics.helper.is_valid_conditional_value')
local parse_conditional_value = require('topics.helper.parse_conditional_value')
local parse_condition_times = require('topics.helper.parse_condition_times')
local CONDITION_SYNTAX = require('topics.helper.condition_syntax')
local sanitize_string = require('topics.helper.sanitize_string')
local MAXSPEED_VALUES = require('topics.roads_bikelanes.maxspeed.maxspeed_values')

-- A road has two speeds: the day speed on workdays (`maxspeed`) and one other speed with the
-- condition under which it applies (`maxspeed_conditional`, `maxspeed_conditional_category`).
-- OSM writes either of them in `maxspeed:conditional`, `maxspeed:forward:conditional` or
-- `maxspeed:backward:conditional`: `maxspeed=50` + `30 @ (Mo-Fr 07:00-17:00)` is Tempo 30 on
-- workdays during the day and 50 at night and on weekends; `maxspeed=50` + `30 @ (22:00-06:00)` is
-- 50 during the day and 30 at night.
--
-- Every speed rule with only weekdays and times sets one or more of three slots: day on workdays
-- (Mo–Fr), day on weekends and holidays, night. A time range counts as day when at least half of it
-- lies within the day window 07:00–19:00, and as night when more than half of it lies outside; a
-- whole day is both. A rule sets the weekend when it names Su or PH or no workday at all, so
-- `Mo-Sa` counts as workdays only; it sets the night only when it names a workday or no days, so
-- `Sa,Su 00:00-24:00` stays on the weekend. Days marked `off` are left out of a rule. A slot without
-- a rule keeps the speed from `maxspeed`; when rules overlap, the lower speed wins. A rule that sets no
-- slot (`Sa 22:00-06:00`, `PH off`) gives the other speed with category `other`.
-- A rule whose ranges cover less than half of the day window on each workday (school start, rush
-- hours) does not set the day slots; it gives the other speed with category `day`. Its night and
-- weekend ranges still set their slots.
-- Rules under other conditions (`wet`, `hgv`, dates) only give the other speed when no time rule does.
-- Leftovers of times or weekdays the reader could not read (`07-17`, `Mo-Thu`) make the value invalid.
-- See README.md for examples.
--
-- A road that is always slower in one direction (`maxspeed:forward`, `maxspeed:backward`) gets that
-- speed with category `direction` when no rule gives another second speed.
--
-- Vehicle-specific keys (`maxspeed:hgv:conditional`, `maxspeed:bus:conditional`) are not read.
--
-- `maxspeed_details` lists every speed that was read, in OSM order: first the speed of `maxspeed`
-- (per direction when `maxspeed:forward|backward` differ), then each readable rule with its condition,
-- e.g. `50;30 (Mo-Fr 07:00-17:00);backward 30 (wet)`. Conditions are normalized and only hold known
-- atoms (`condition_syntax.lua`); unreadable rules are left out.

local NONE = 'none' -- no speed limit, e.g. `none @ (22:00-06:00)` on a motorway

local KEYS = {
  { key = 'maxspeed:conditional', directions = { 'forward', 'backward' } },
  { key = 'maxspeed:forward:conditional', directions = { 'forward' } },
  { key = 'maxspeed:backward:conditional', directions = { 'backward' } },
}

local DAY_WINDOW = { from = 420, to = 1140 } -- 07:00–19:00 in minutes since midnight
local SHORT_DAY = (DAY_WINDOW.to - DAY_WINDOW.from) / 2
local WORKDAYS = { Mo = true, Tu = true, We = true, Th = true, Fr = true }

local ALL_DAYS = { 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su' }

---@param list string[]
---@return table<string, true>
local function to_set(list)
  local set = {}
  for _, item in ipairs(list) do set[item] = true end
  return set
end

-- Weekday names that `parse_condition_times` does not read: English and German names, lower case
local WEEKDAY_NAMES = to_set({
  'mo', 'mon', 'monday', 'tu', 'tue', 'tues', 'tuesday', 'we', 'wed', 'wednesday', 'th', 'thu', 'thur',
  'thurs', 'thursday', 'fr', 'fri', 'friday', 'sa', 'sat', 'saturday', 'su', 'sun', 'sunday', 'di', 'mi', 'do',
  'so',
})
local MONTHS = to_set({ 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec' })

local CATEGORY_ORDER = { weather = 1, vehicle = 2, other = 3 }
local WEATHER = { wet = true, snow = true }
local VEHICLE_PATTERNS = {
  '^hgv', '^bus$', '^coach$', '^psv$', '^goods$', '^hazmat', '^trailer$', '^caravan$', '^motorhome$',
  '^motorcar$', '^motorcycle$', '^agricultural$', '^forestry$', '^delivery$', '^destination$',
  '^vehicle$', '^motor_vehicle$', '^maxweight', '^weight', '^axleload', '^length', '^height', '^width',
}

---@alias Speed number|'none'

local MAX_SPEED = 300

---@param value string
---@return Speed|nil
local function to_speed(value)
  if value == NONE then return NONE end
  if value == 'walk' then return MAXSPEED_VALUES.walk end
  if not value:match('^%d+%.?%d*$') then return nil end
  local speed = tonumber(value)
  if speed and speed > 0 and speed <= MAX_SPEED then return speed end
  return nil
end

---@param a Speed|nil
---@param b Speed|nil
---@return Speed|nil the lower speed; `none` is the highest
local function lower(a, b)
  if a == nil then return b end
  if b == nil or a == b then return a end
  if a == NONE then return b end
  if b == NONE then return a end
  return math.min(a, b)
end

---@param word string
---@return boolean
local function is_weekday_name(word)
  return WEEKDAY_NAMES[word:lower()] == true
end

-- A time or weekday that `parse_condition_times` left over: `06:00-17:030`, `07.00-17.00`, `07-17`,
-- `??:00`, `Mo-Thu`, `Mon-Fri`. Open ends (`20:00+`), sunrise/sunset, dates (`Nov 01-15`) and vehicle
-- limits (`weight>7.25`, `weight > 7.25`) are readable conditions.
---@param atom string
---@param has_month boolean another atom of the condition is a month
---@return boolean
local function is_broken_time(atom, has_month)
  if atom:find('?', 1, true) then return true end
  if atom:find('[<>=]') then return false end
  local first, second = atom:match('^(%a+)%-(%a+)$')
  if first then return is_weekday_name(first) or is_weekday_name(second) end
  if atom:match('^%a+$') then return is_weekday_name(atom) end
  if atom:find('%d:%d') or atom:find('^:%d') then
    local lower_atom = atom:lower()
    if lower_atom:find('sun') or lower_atom:find('dawn') or lower_atom:find('dusk') then return false end
    return not atom:match('^%d%d?:%d%d%+$')
  end
  if atom:find('%d%.%d%d%-%d') then return true end
  local from, to = atom:match('^(%d%d?)%-(%d%d?)$')
  return from ~= nil and not has_month and tonumber(from) <= 24 and tonumber(to) <= 24
end

---@param atoms string[]
---@return boolean
local function has_broken_time(atoms)
  local has_month = false
  for _, atom in ipairs(atoms) do
    if MONTHS[atom:lower()] then has_month = true end
  end
  for _, atom in ipairs(atoms) do
    if is_broken_time(atom, has_month) then return true end
  end
  return false
end

---@param atoms string[]
---@return 'weather'|'vehicle'|'other'
local function condition_category(atoms)
  local all_weather = true
  for _, atom in ipairs(atoms) do
    if not WEATHER[atom:lower()] then all_weather = false end
  end
  if all_weather then return 'weather' end
  for _, atom in ipairs(atoms) do
    for _, pattern in ipairs(VEHICLE_PATTERNS) do
      if atom:lower():match(pattern) then return 'vehicle' end
    end
  end
  return 'other'
end

---@param rule ConditionTimeRule
---@return integer[][] ranges in minutes since midnight that do not cross midnight
local function segments_of(rule)
  if rule.crosses_midnight then return { { rule.from, 1440 }, { 0, rule.to } } end
  return { { rule.from, rule.to } }
end

---@param rule ConditionTimeRule
---@return boolean day
---@return boolean night
local function day_or_night(rule)
  local length, inside = 0, 0
  for _, segment in ipairs(segments_of(rule)) do
    length = length + segment[2] - segment[1]
    inside = inside + math.max(0, math.min(segment[2], DAY_WINDOW.to) - math.max(segment[1], DAY_WINDOW.from))
  end
  return inside * 2 >= length, (length - inside) * 2 > length or length == 1440
end

---@param days string[]|nil
---@param match fun(day: string): boolean
---@return boolean
local function any_day(days, match)
  if days == nil then return true end
  for _, day in ipairs(days) do
    if match(day) then return true end
  end
  return false
end

---@class MaxspeedSlots
---@field base Speed|nil Speed from `maxspeed` for this direction
---@field set table<'workday'|'weekend'|'night', Speed> Lowest speed of the time rules per slot
---@field short Speed|nil Lowest speed of the short day rules
---@field other { speed: Speed, category: string }|nil Lowest rule under a condition that is not a time

---@param slots MaxspeedSlots
---@param name 'workday'|'weekend'|'night'
---@return Speed|nil
local function slot(slots, name)
  if slots.set[name] ~= nil then return slots.set[name] end
  return slots.base
end

---@param rule ConditionTimeRule
---@return boolean
local function on_workdays_of(rule)
  return any_day(rule.days, function(d) return WORKDAYS[d] == true end)
end

-- Short when the day ranges cover less than half of the day window on every workday
---@param rules ConditionTimeRule[]
---@return boolean
local function is_short_day(rules)
  local longest = 0
  for workday in pairs(WORKDAYS) do
    local covered, minutes = {}, 0
    for _, rule in ipairs(rules) do
      if day_or_night(rule) and any_day(rule.days, function(d) return d == workday end) then
        for _, segment in ipairs(segments_of(rule)) do
          for minute = math.max(segment[1], DAY_WINDOW.from), math.min(segment[2], DAY_WINDOW.to) - 1 do
            if not covered[minute] then covered[minute], minutes = true, minutes + 1 end
          end
        end
      end
    end
    longest = math.max(longest, minutes)
  end
  return longest > 0 and longest < SHORT_DAY
end

-- `07:00-17:00; Sa,Su off` applies on Mo–Fr only
---@param rules ConditionTimeRule[]
---@param off_days string[]
---@return ConditionTimeRule[]
local function without_off_days(rules, off_days)
  if #off_days == 0 then return rules end
  local off = to_set(off_days)
  local result = {}
  for _, rule in ipairs(rules) do
    local days = {}
    for _, day in ipairs(rule.days or ALL_DAYS) do
      if not off[day] then days[#days + 1] = day end
    end
    result[#result + 1] = { days = days, from = rule.from, to = rule.to, crosses_midnight = rule.crosses_midnight }
  end
  return result
end

---@param slots MaxspeedSlots
---@param speed Speed
---@param rule ConditionTimeRule
---@return boolean set whether the rule set a slot
local function apply_time_rule(slots, speed, rule)
  if rule.days and #rule.days == 0 then return false end
  local day, night = day_or_night(rule)
  local set = false
  local function set_slot(name)
    slots.set[name] = lower(slots.set[name], speed)
    set = true
  end
  local on_workdays = on_workdays_of(rule)
  local on_weekends = any_day(rule.days, function(d) return d == 'Su' or d == 'PH' end) or not on_workdays
  if day and on_workdays then set_slot('workday') end
  if day and on_weekends then set_slot('weekend') end
  if night and on_workdays then set_slot('night') end
  return set
end

---@param slots MaxspeedSlots
---@param speed Speed
---@param category string
local function apply_other_rule(slots, speed, category)
  local current = slots.other
  if not current
    or CATEGORY_ORDER[category] < CATEGORY_ORDER[current.category]
    or (category == current.category and lower(speed, current.speed) == speed) then
    slots.other = { speed = speed, category = category }
  end
end

---@param slots MaxspeedSlots
---@return { speed: Speed, category: string }|nil
local function second_speed(slots)
  local workday, weekend, night = slot(slots, 'workday'), slot(slots, 'weekend'), slot(slots, 'night')
  local night_differs = night ~= nil and night ~= workday
  local weekend_differs = weekend ~= nil and weekend ~= workday
  if night_differs and weekend_differs and night == weekend then
    return { speed = night, category = 'night_and_weekend' }
  end
  if night_differs then return { speed = night, category = 'night' } end
  if weekend_differs then return { speed = weekend, category = 'weekend' } end
  if slots.short ~= nil and slots.short ~= workday then return { speed = slots.short, category = 'day' } end
  if slots.other and slots.other.speed ~= workday then return slots.other end
  return nil
end

---@param speed Speed
---@return string
local function speed_text(speed)
  if speed == NONE then return NONE end
  return ('%g'):format(speed)
end

-- `Mo-Fr: 07:00-17:00 ; Sa 08:00-12:00` → `(Mo-Fr 07:00-17:00; Sa 08:00-12:00)`. The `;` between the rules
-- stays: a rule after `;` starts again with all days, times after `,` keep the days before them.
-- Comments in quotes and unknown atoms become `other_condition`; `weight>7.5` → `weight > 7.5`.
---@param condition string the normalized condition from `parse_condition_times`
---@return string
local function condition_text(condition)
  local text = condition:gsub('"[^"]*"', CONDITION_SYNTAX.UNKNOWN):gsub('"', ' ')
  text = text:gsub('%s*([<>]=?)%s*', ' %1 ')
  text = CONDITION_SYNTAX.clean(text)
  -- opening_hours: `,` lists times or days without a space, `, ` after a time starts an additional rule
  text = text:gsub('%s*;%s*', '; '):gsub('%s*,%s*', ','):gsub('(%d),(%a)', '%1, %2'):gsub('%s+', ' '):gsub('^ ', ''):gsub(' $', '')
  if text == '' then text = CONDITION_SYNTAX.UNKNOWN end
  return '(' .. sanitize_string(text) .. ')'
end

---@param slots table<string, MaxspeedSlots>
---@return string[]
local function base_details(slots)
  local forward, backward = slots.forward.base, slots.backward.base
  if forward == backward then
    return forward ~= nil and { speed_text(forward) } or {}
  end
  local details = {}
  if forward ~= nil then details[#details + 1] = 'forward ' .. speed_text(forward) end
  if backward ~= nil then details[#details + 1] = 'backward ' .. speed_text(backward) end
  return details
end

---@param a { speed: Speed, category: string }|nil
---@param b { speed: Speed, category: string }|nil
---@return boolean
local function same(a, b)
  return a ~= nil and b ~= nil and a.speed == b.speed and a.category == b.category
end

---@param tags OsmTags
---@param base_speed number|nil The speed from `maxspeed` and its fallbacks
---@return { maxspeed: Speed|nil, day_from_rule: boolean, maxspeed_conditional: number|nil, maxspeed_conditional_category: string|nil, maxspeed_conditional_direction: string|nil, maxspeed_details: string|nil, invalid_tags: table<string, string> }
local function maxspeed_conditional(tags, base_speed)
  ---@type table<string, MaxspeedSlots>
  local slots = {}
  for _, direction in ipairs({ 'forward', 'backward' }) do
    local own = to_speed(tags['maxspeed:' .. direction] or '')
    local speed = own or to_speed(tags.maxspeed or '') or base_speed
    slots[direction] = { base = speed, set = {} }
  end

  local invalid_tags = {}
  local has_rule = false
  local details = base_details(slots)
  local has_details = slots.forward.base ~= slots.backward.base
  for _, entry in ipairs(KEYS) do
    local value = tags[entry.key]
    if value then
      local readable, broken = false, false
      local parsed = is_valid_conditional_value(value) and parse_conditional_value(value) or {}
      for _, part in ipairs(parsed) do
        local speed = to_speed(part.value)
        local times, condition = parse_condition_times(part.condition)
        if speed and times and not has_broken_time(times.other) then
          readable = true
          local prefix = #entry.directions == 1 and (entry.directions[1] .. ' ') or ''
          details[#details + 1] = prefix .. speed_text(speed) .. ' ' .. condition_text(condition)
          local rules = without_off_days(times.rules, times.off_days)
          local short = #times.other == 0 and is_short_day(rules)
          for _, direction in ipairs(entry.directions) do
            if #times.other == 0 then
              local used = false
              for _, rule in ipairs(rules) do
                if short and day_or_night(rule) and on_workdays_of(rule) then
                  slots[direction].short = lower(slots[direction].short, speed)
                  used = true
                elseif apply_time_rule(slots[direction], speed, rule) then
                  used = true
                end
              end
              -- A rule for weekend nights only (`Sa 22:00-06:00`) or without a time (`PH off`)
              if not used then apply_other_rule(slots[direction], speed, 'other') end
            else
              apply_other_rule(slots[direction], speed, condition_category(times.other))
            end
          end
        else
          broken = true
        end
      end
      if readable then has_rule, has_details = true, true end
      if broken or not readable then invalid_tags[entry.key] = value end
    end
  end

  local maxspeed_details = has_details and table.concat(details, ';') or nil
  if not has_rule and next(invalid_tags) ~= nil then
    return { maxspeed_conditional_category = 'invalid', maxspeed_details = maxspeed_details, invalid_tags = invalid_tags }
  end

  -- Like `maxspeed_direct`: a road counts as slow only when it is slow in both directions.
  local day = slot(slots.forward, 'workday')
  local backward_day = slot(slots.backward, 'workday')
  if backward_day ~= nil and (day == nil or lower(day, backward_day) == day) then day = backward_day end

  local candidates = {}
  for _, direction in ipairs({ 'forward', 'backward' }) do
    local own_day = slots[direction].set.workday
    if own_day ~= nil and own_day ~= day then
      -- A day rule that makes only this direction slower than the road
      candidates[direction] = { speed = own_day, category = 'day' }
    else
      candidates[direction] = second_speed(slots[direction])
      local workday = slot(slots[direction], 'workday')
      if candidates[direction] == nil and workday ~= nil and workday ~= day then
        -- This direction is always slower: `maxspeed:forward=30` + `maxspeed:backward=50`
        candidates[direction] = { speed = workday, category = 'direction' }
      end
    end
  end

  -- The direction is only set when the second speed applies to one direction (`forward`, `backward`)
  local forward, backward = candidates.forward, candidates.backward
  local second, direction
  if same(forward, backward) then
    second = forward
  else
    -- A time or other condition wins over a speed that only differs by direction
    if forward and backward and (forward.category == 'direction') ~= (backward.category == 'direction') then
      if forward.category == 'direction' then forward = nil else backward = nil end
    end
    if forward and (not backward or lower(forward.speed, backward.speed) == forward.speed) then
      second, direction = forward, 'forward'
    elseif backward then
      second, direction = backward, 'backward'
    end
  end

  return {
    maxspeed = day,
    day_from_rule = slots.forward.set.workday ~= nil or slots.backward.set.workday ~= nil,
    maxspeed_conditional = second and second.speed ~= NONE and second.speed or nil,
    maxspeed_conditional_category = second and second.category or nil,
    maxspeed_conditional_direction = direction,
    maxspeed_details = maxspeed_details,
    invalid_tags = invalid_tags,
  }
end

return maxspeed_conditional
