describe('`point_in_largest_area`', function()
  local point_in_largest_area = require('topics.helper.point_in_largest_area')

  local function area(size)
    return {
      num_geometries = function() return 1 end,
      area = function() return size end,
      pole_of_inaccessibility = function() return 'point in ' .. size end,
    }
  end

  local function areas(parts)
    return {
      num_geometries = function() return #parts end,
      geometry_n = function(_, n) return parts[n] end,
      geometries = function()
        local i = 0
        return function()
          i = i + 1
          return parts[i]
        end
      end,
      pole_of_inaccessibility = function() return nil end,
    }
  end

  it('uses the only area', function()
    assert.are.equal('point in 5', point_in_largest_area(area(5)))
  end)

  it('uses the largest of several areas', function()
    assert.are.equal('point in 9', point_in_largest_area(areas({ area(3), area(9), area(5) })))
  end)

  it('returns no point when there is no geometry', function()
    assert.is_nil(point_in_largest_area(areas({})))
  end)
end)
