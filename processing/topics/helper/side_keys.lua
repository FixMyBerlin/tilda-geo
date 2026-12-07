-- Keys that can hold a value per side of the centerline: `cycleway`, `cycleway:left`, … `sidewalk:both`.
local prefixes = { 'cycleway', 'sidewalk' }
local infixes = { '', ':left', ':right', ':both' }

---@type string[] `cycleway`, `cycleway:left`, … `sidewalk:both`
local side_keys = {}
for _, prefix in ipairs(prefixes) do
  for _, infix in ipairs(infixes) do
    table.insert(side_keys, prefix .. infix)
  end
end

return {
  prefixes = prefixes,
  infixes = infixes,
  side_keys = side_keys,
}
