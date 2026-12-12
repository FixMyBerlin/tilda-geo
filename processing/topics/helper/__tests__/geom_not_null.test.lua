-- A way or relation at the edge of the extract whose members are missing has no geometry.
-- With `not_null = true` osm2pgsql does not insert such a row (https://osm2pgsql.org/doc/manual.html#handling-of-null-in-insert-function).
-- The scaffold tables are filled by SQL only; there a NOT NULL constraint would stop the processing.
local sql_filled = { ['/processing/topics/parking/parkings/parking_scaffold_tables.lua'] = true }

describe('geom columns', function()
  it('are not_null in every table that Lua writes', function()
    local missing = {}
    local files = assert(io.popen("find /processing/topics -name '*.lua' -not -path '*/__tests__/*'"))
    for path in files:lines() do
      if sql_filled[path] then goto continue end
      local line_number = 0
      for line in io.lines(path) do
        line_number = line_number + 1
        if line:match("column = 'geom',%s+type = '") and not line:match('not_null = true') then
          table.insert(missing, path .. ':' .. line_number)
        end
      end
      ::continue::
    end
    files:close()
    assert.are.same({}, missing)
  end)
end)
