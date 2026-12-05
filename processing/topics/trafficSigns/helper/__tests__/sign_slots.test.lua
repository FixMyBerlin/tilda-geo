describe('sign_slots', function()
  local sign_slots = require('topics.trafficSigns.helper.sign_slots')
  local ONEWAY_VALUES = { 'yes', '-1', 'no' }

  local function for_each_oneway(fn)
    for _, oneway in ipairs(ONEWAY_VALUES) do
      fn(oneway)
    end
  end

  -- Row: base X, no :forward, no :backward. Base fills the travel direction(s).
  it('fills both slots from the base sign on a two-way way', function()
    local slots = sign_slots({ traffic_sign = 'DE:240' }, 'no')
    assert.are.same(slots, { forward = 'DE:240', backward = 'DE:240', malformed = false })
  end)

  it('fills only the forward slot from the base sign on a oneway=yes way', function()
    local slots = sign_slots({ traffic_sign = 'DE:240' }, 'yes')
    assert.are.same(slots, { forward = 'DE:240', backward = nil, malformed = false })
  end)

  it('fills only the backward slot from the base sign on a oneway=-1 way', function()
    local slots = sign_slots({ traffic_sign = 'DE:240' }, '-1')
    assert.are.same(slots, { forward = nil, backward = 'DE:240', malformed = false })
  end)

  it('reads traffic_sign:both like a base sign', function()
    local slots = sign_slots({ ['traffic_sign:both'] = 'DE:240' }, 'yes')
    assert.are.same(slots, { forward = 'DE:240', backward = nil, malformed = false })
  end)

  -- Row: - F -. The forward slot is F, the backward slot stays unknown.
  it('fills only the forward slot from :forward', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({ ['traffic_sign:forward'] = 'DE:240' }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = nil, malformed = false })
    end)
  end)

  -- Row: - - B. The backward slot is B, the forward slot stays unknown.
  it('fills only the backward slot from :backward', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({ ['traffic_sign:backward'] = 'DE:241' }, oneway)
      assert.are.same(slots, { forward = nil, backward = 'DE:241', malformed = false })
    end)
  end)

  -- Row: - F B. Both slots come from their own tag.
  it('fills both slots from :forward and :backward', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({
        ['traffic_sign:forward'] = 'DE:240',
        ['traffic_sign:backward'] = 'DE:241',
      }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = 'DE:241', malformed = false })
    end)
  end)

  -- Row: X F B. Forward and backward come from their tags; X differing from F is malformed.
  it('marks a base sign that differs from :forward as malformed', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({
        traffic_sign = 'DE:250',
        ['traffic_sign:forward'] = 'DE:240',
        ['traffic_sign:backward'] = 'DE:241',
      }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = 'DE:241', malformed = true })
    end)
  end)

  it('does not mark a base sign equal to :forward as malformed', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({
        traffic_sign = 'DE:240',
        ['traffic_sign:forward'] = 'DE:240',
        ['traffic_sign:backward'] = 'DE:241',
      }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = 'DE:241', malformed = false })
    end)
  end)

  -- Row: X F -. The base duplicates the forward sign; the backward slot stays unknown.
  it('uses the forward sign and leaves the backward slot unknown when the base duplicates it', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({
        traffic_sign = 'DE:240',
        ['traffic_sign:forward'] = 'DE:240',
      }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = nil, malformed = false })
    end)
  end)

  -- Row: X - B. The base fills forward; :backward overrides the backward slot.
  it('fills forward from the base sign and backward from :backward', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({
        traffic_sign = 'DE:240',
        ['traffic_sign:backward'] = 'DE:241',
      }, oneway)
      assert.are.same(slots, { forward = 'DE:240', backward = 'DE:241', malformed = false })
    end)
  end)

  it('returns empty slots for a way without signs', function()
    for_each_oneway(function(oneway)
      local slots = sign_slots({ highway = 'residential' }, oneway)
      assert.are.same(slots, { forward = nil, backward = nil, malformed = false })
    end)
  end)
end)
