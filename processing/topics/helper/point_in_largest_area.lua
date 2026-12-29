-- A point inside the area. When the area has several separate parts, the point is in the largest one,
-- because osm2pgsql returns no point for more than one part.
-- @see https://osm2pgsql.org/doc/manual.html#geometry-objects-in-lua
---@param geom OsmGeometry
---@return OsmGeometry
local function point_in_largest_area(geom)
  local largest = geom
  if geom:num_geometries() > 1 then
    largest = geom:geometry_n(1)
    for part in geom:geometries() do
      if part:area() > largest:area() then largest = part end
    end
  end
  return largest:pole_of_inaccessibility()
end

return point_in_largest_area
