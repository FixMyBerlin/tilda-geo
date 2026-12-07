-- osm2pgsql style that loads one topic and measures where its Lua time goes.
-- Run it through `processing/profiling/profile-topic.sh`, see `processing/profiling/README.md`.
--
-- Env:
--   PROFILE_TOPIC   topic folder name, e.g. `roads_bikelanes`
--   PROFILE_MODE    `callbacks` (default): CPU time per osm2pgsql callback only
--                   `sample`: also attribute CPU time to Lua functions (instruction-count hook)
--                   `noop`: load the topic but skip all callbacks (osm2pgsql floor without Lua work)
--   PROFILE_SAMPLE_EVERY  VM instructions between samples (default 1000)
--   PROFILE_REPORT  file path for the report (default: stdout)
--
-- Times are process CPU seconds (`os.clock`). osm2pgsql's own threads add a little to them; the
-- wall time of each stage is in the osm2pgsql log.

local topic = assert(os.getenv('PROFILE_TOPIC'), 'PROFILE_TOPIC is required')
local mode = os.getenv('PROFILE_MODE') or 'callbacks'
-- LuaJIT runs no count hooks inside compiled code; sampling needs the interpreter.
if mode == 'sample' and jit then jit.off() end
local sample_every = tonumber(os.getenv('PROFILE_SAMPLE_EVERY') or '1000')
local report_path = os.getenv('PROFILE_REPORT')
if report_path == '' then report_path = nil end

local load_start = os.clock()
dofile('/processing/topics/' .. topic .. '/' .. topic .. '.lua')
local load_seconds = os.clock() - load_start

local CALLBACK_NAMES = { 'process_node', 'process_way', 'process_relation', 'process_untagged_node', 'process_untagged_way', 'process_untagged_relation', 'select_relation_members' }

local callback_stats = {}
local function_stats = {}
local last_clock = os.clock()

-- Every `sample_every` instructions: the CPU time since the last sample goes to the function on top of
-- the stack (self) and once to every distinct function on the stack (inclusive).
local function sample_hook()
  local now = os.clock()
  local delta = now - last_clock
  last_clock = now
  local seen = {}
  local level = 2
  while true do
    local info = debug.getinfo(level, 'S')
    if not info then break end
    if info.what ~= 'C' then
      local key = info.short_src .. ':' .. info.linedefined
      local stat = function_stats[key]
      if not stat then
        stat = { self = 0, total = 0 }
        function_stats[key] = stat
      end
      if level == 2 then stat.self = stat.self + delta end
      if not seen[key] then
        stat.total = stat.total + delta
        seen[key] = true
      end
    end
    level = level + 1
  end
end

local function wrap(name, callback)
  local stat = { calls = 0, seconds = 0 }
  callback_stats[name] = stat
  if mode == 'noop' then
    return function() stat.calls = stat.calls + 1 end
  end
  return function(...)
    stat.calls = stat.calls + 1
    local start = os.clock()
    if mode == 'sample' then
      last_clock = start
      debug.sethook(sample_hook, '', sample_every)
    end
    local result = callback(...)
    if mode == 'sample' then
      debug.sethook()
      sample_hook()
    end
    stat.seconds = stat.seconds + (os.clock() - start)
    return result
  end
end

for _, name in ipairs(CALLBACK_NAMES) do
  local callback = osm2pgsql[name]
  if callback then osm2pgsql[name] = wrap(name, callback) end
end

local function write_report()
  local lines = {}
  local function add(line) lines[#lines + 1] = line end
  add(string.format('# Lua profile: %s (mode %s)', topic, mode))
  add(string.format('module load: %.2fs CPU', load_seconds))
  add('')
  add('callback                     calls        CPU s   µs/call')
  for _, name in ipairs(CALLBACK_NAMES) do
    local stat = callback_stats[name]
    if stat then
      local per_call = stat.calls > 0 and stat.seconds / stat.calls * 1e6 or 0
      add(string.format('%-24s %10d %12.2f %9.2f', name, stat.calls, stat.seconds, per_call))
    end
  end
  if mode == 'sample' then
    local keys = {}
    local sampled_total = 0
    for key, stat in pairs(function_stats) do
      keys[#keys + 1] = key
      sampled_total = sampled_total + stat.self
    end
    add('')
    add(string.format('sampled CPU: %.2fs (every %d instructions)', sampled_total, sample_every))
    for _, sort_by in ipairs({ 'self', 'total' }) do
      table.sort(keys, function(a, b) return function_stats[a][sort_by] > function_stats[b][sort_by] end)
      add('')
      add(string.format('## Top 60 by %s time', sort_by))
      add('    self s    self%    total s   total%  function')
      for i = 1, math.min(60, #keys) do
        local stat = function_stats[keys[i]]
        add(string.format('%10.2f %7.1f%% %10.2f %7.1f%%  %s', stat.self, stat.self / sampled_total * 100, stat.total, stat.total / sampled_total * 100, keys[i]))
      end
    end
  end
  local text = table.concat(lines, '\n') .. '\n'
  if report_path then
    local file = assert(io.open(report_path, 'w'))
    file:write(text)
    file:close()
  else
    io.stdout:write(text)
  end
end

local after_relations = osm2pgsql.after_relations
function osm2pgsql.after_relations(...)
  if after_relations then after_relations(...) end
  write_report()
end
