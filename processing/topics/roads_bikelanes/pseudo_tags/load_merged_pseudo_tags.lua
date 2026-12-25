local ffi = require('ffi')
local dkjson = require('dkjson')

-- FFI arrays, because plain Lua tables with millions of numbers would slow down the garbage collection.
---@param file file*
---@param count number
---@return table numbers FFI array, starts at 0
local function read_numbers(file, count)
  local bytes = file:read(count * 8) or ''
  assert(#bytes == count * 8, 'The pseudo tags file is incomplete')
  local numbers = ffi.new('double[?]', count)
  ffi.copy(numbers, bytes, #bytes)
  return numbers
end

---@return number|nil position of the id in the ascending ids (binary search)
local function find_position(ids, count, id)
  local low, high = 0, count - 1
  while low <= high do
    local middle = math.floor((low + high) / 2)
    if ids[middle] == id then return middle end
    if ids[middle] < id then low = middle + 1 else high = middle - 1 end
  end
  return nil
end

-- What the file holds is described in `buildPseudoTagsFile.ts` (`writePseudoTagsFile`).
---@param directory string|nil only for tests
---@return table lookup way id → tags or nil. Many ways share one table, so never change it.
local function load_merged_pseudo_tags(directory)
  local file = assert(io.open((directory or '/data/pseudoTagsData') .. '/pseudo_tags.bin', 'rb'))
  local way_count = read_numbers(file, 1)[0]
  local way_ids = read_numbers(file, way_count)
  local tag_set_numbers = read_numbers(file, way_count)
  local tag_sets = assert(dkjson.decode(file:read('*a')), 'The pseudo tags file is incomplete')
  file:close()

  return setmetatable({}, {
    __index = function(_, way_id)
      local position = find_position(way_ids, way_count, way_id)
      return position and tag_sets[tag_set_numbers[position]]
    end,
  })
end

return load_merged_pseudo_tags
