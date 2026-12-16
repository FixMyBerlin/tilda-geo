local DESC = require('topics.helper.tilda_description')
local contains_substring = require('topics.helper.contains_substring')
local SET = require('topics.helper.sets')
local SIDEPATH = require('topics.roads_bikelanes.bikelanes.categories.category_is_sidepath')
local create_subcategories_adjoining_or_isolated = require('topics.roads_bikelanes.bikelanes.categories.create_subcategories_adjoining_or_isolated')
local sanitize_traffic_sign = require('topics.helper.sanitize_traffic_sign')
local is_bicycle_road = require('topics.roads_bikelanes.helper.is_bicycle_road')
local derive_traffic_signs = require('topics.helper.derive_traffic_signs')
local SANITIZE_ROAD_TAGS = require('topics.roads_bikelanes.helper.sanitize_road_tags')
local extract_value_from_lanes = require('topics.roads_bikelanes.bikelanes.helper.extract_value_from_lanes')
local carriageway_side = require('topics.roads_bikelanes.bikelanes.helper.carriageway_side')
local is_mtb_path = require('topics.roads_bikelanes.bikelanes.helper.is_mtb_path')

local is_crossing_pattern -- forward declaration for use in category conditions below

---Helper function to check this object is also a `cyclewayOnHighwayBetweenLanes`
---@param tags OsmTags The tags to check
local function has_cycleway_on_highway_between_lanes_conditions(tags)
  if tags._side == 'left' or tags._side == 'right' then
    -- Check Untransformed tags
    if contains_substring(tags['cycleway:lanes'], '|lane|') then return true end
    if contains_substring(tags['bicycle:lanes'], '|designated|') then return true end
    -- `cycleway:lanes=*|lane|*` gets unnested to `tags.lanes`
    if contains_substring(tags.lanes, '|lane|') then return true end
    -- The transformation copies `bicycle:lanes` from the parent unless the side has its own value, so we look at the `_parent` as well
    if tags._parent and contains_substring(tags._parent['bicycle:lanes'], '|designated|') then return true end
  end
  return false
end

local LANE_TYPES = SET.set({ 'advisory', 'exclusive' })

---A lane mapped as a line of its own that has the type of the lane but no `cycleway=lane`.
---Both keys are known, `lane=*` and `cycleway:lane=*` (which the transformation unnests to `lane`).
---Any `cycleway=*` value (crossing, link, track, …) says what the way is and wins.
---Not for the sides of a road: `cycleway:both:lane=*` next to `cycleway:right=lane` would add a lane on the left.
---@param tags OsmTags The tags to check
---@return boolean
local function is_own_line_with_lane_type_only(tags)
  return tags.highway == 'cycleway'
    and tags.cycleway == nil
    and tags._parent == nil
    and LANE_TYPES[tags.lane] ~= nil
end

---@class BikelaneCategory
local BikelaneCategory = {}
BikelaneCategory.__index = BikelaneCategory

---@param args {
--- id: string,
--- desc: string,
--- infrastructureExists: boolean,
--- implicitOneWay: boolean,
--- implicitOneWayConfidence: 'high'|'medium'|'low'|'not_applicable',
--- copySurfaceSmoothnessFromParent: boolean, -- Whether this category should copy surface/smoothness values from parent highway
--- isBicycleRoad?: boolean, -- Bicycle road (Fahrradstraße): the way is the road itself, with the road's parking on both sides. See `derive_traffic_mode`
--- onParentRoad?: boolean, -- Own space for cycling on the carriageway of a road (lanes): takes the context of its parent road (e.g. `parent_maxspeed`), not of itself. See `derive_bikelane_maxspeed`, `derive_traffic_mode`
--- sharedWithMotorTraffic?: boolean, -- Cycling in the same space as motor traffic (bus lane, shared lane): the road's rules apply to it, like on a bicycle road (e.g. its own `maxspeed`). See `derive_bikelane_maxspeed`
--- sharedWithBuses?: boolean, -- Bus lane with bicycles or bicycle lane with buses
--- bicycleSurface?: BikelaneBicycleSurface, -- How `surface:bicycle` applies, see `derive_bikelane_surface_tags`; nil ignores it
--- position?: 'adjoining'|'isolated'|'adjoiningOrIsolated', -- Set by `create_subcategories_adjoining_or_isolated`
--- condition: fun(tags: OsmTags): (boolean|nil),
--- process: fun(tags: OsmTags): (OsmTags|nil)|nil, -- Optional function to process tags after categorization
--- }
---@return BikelaneCategory
function BikelaneCategory.new(args)
  ---@class BikelaneCategory
  local self = setmetatable({}, BikelaneCategory)
  self.id = args.id
  self.desc = args.desc
  self.infrastructureExists = args.infrastructureExists
  self.implicitOneWay = args.implicitOneWay
  self.implicitOneWayConfidence = args.implicitOneWayConfidence
  self.copySurfaceSmoothnessFromParent = args.copySurfaceSmoothnessFromParent
  self.isBicycleRoad = args.isBicycleRoad == true
  self.onParentRoad = args.onParentRoad == true
  self.sharedWithMotorTraffic = args.sharedWithMotorTraffic == true
  self.sharedWithBuses = args.sharedWithBuses == true
  self.bicycleSurface = args.bicycleSurface
  self.position = args.position
  self.condition = args.condition
  self.process = args.process
  return self
end

---@param tags OsmTags
---@return boolean|nil
function BikelaneCategory:is_active(tags)
  return self.condition(tags)
end

local DATA_NO_VALUES = SET.set({ 'no', 'none' })

local dataNo = BikelaneCategory.new({
  id = 'data_no',
  desc = 'The explicit absence of bike infrastrucute',
  infrastructureExists = false,
  implicitOneWay = false, -- explicit absence category
  implicitOneWayConfidence = 'not_applicable',
  copySurfaceSmoothnessFromParent = false,
  condition = function(tags)
    if DATA_NO_VALUES[tags.cycleway] then
      return true
    end
  end
})

local isSeparate = BikelaneCategory.new({
  id = 'separate_geometry',
  desc = '',
  infrastructureExists = false,
  implicitOneWay = false, -- explicit absence category
  implicitOneWayConfidence = 'not_applicable',
  copySurfaceSmoothnessFromParent = false,
  condition = function(tags)
    if tags.cycleway == 'separate' then
      return true
    end
  end
})

-- for oneways we assume that the tag `cycleway=*` significates that there's one bike line on the right
-- in the direction of travel, which is the left side of the way on `oneway=-1`
-- TODO: this assumes right hand traffic (would be nice to specify this as an option)
local implicitOneWay = BikelaneCategory.new({
  id = 'not_expected',
  desc = '',
  infrastructureExists = false,
  implicitOneWay = false, -- explicit absence category
  implicitOneWayConfidence = 'not_applicable',
  copySurfaceSmoothnessFromParent = false,
  condition = function(tags)
    local result = tags._prefix == 'cycleway' and tags._infix == '' -- object is created from implicit case
    result = result and tags._parent['oneway:bicycle'] ~= 'no'      -- is oneway w/o bike exception
    result = result and (
      (tags._parent.oneway == 'yes' and tags._side == 'left') or    -- the side against the traffic
      (tags._parent.oneway == '-1' and tags._side == 'right')
    )
    if result then
      return true
    end
  end
})

-- https://wiki.openstreetmap.org/wiki/DE:Tag:highway=pedestrian
local pedestrianAreaBicycleYes = BikelaneCategory.new({
  id = 'pedestrianAreaBicycleYes',
  desc = 'Pedestrian area (DE:Fußgängerzonen) with' ..
      ' explicit allowance for bicycles (`bicycle=yes`). `dismount` counts as `no`.' ..
      ' (We only process the ways, not the `area=yes` Polygon.)',
  infrastructureExists = true,
  implicitOneWay = false, -- 'oneway=assumed_no' because road is shared
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = false,
  bicycleSurface = 'strip',
  condition = function(tags)
    if tags.highway == 'pedestrian' and (tags.bicycle == 'yes' or tags.bicycle == 'designated') then
      return true
    end
  end
})

-- https://wiki.openstreetmap.org/wiki/DE:Key:bicycle%20road
-- traffic_sign=DE:244, https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:244
local bicycleRoad = BikelaneCategory.new({
  id = 'bicycleRoad',
  desc = 'Bicycle road (DE: Fahrradstraße)',
  infrastructureExists = true,
  isBicycleRoad = true,
  implicitOneWay = false, -- 'oneway=assumed_no' because road is shared
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  bicycleSurface = 'strip',
  condition = function(tags)
    return is_bicycle_road(tags)
  end
})

-- Fahrradstraße / Fußgängerzone Rad frei: the way is the cycling facility itself, not a sidepath of another road.
---@param tags OsmTags
---@return boolean|nil
local function is_own_cycling_facility(tags)
  return bicycleRoad:is_active(tags) or pedestrianAreaBicycleYes:is_active(tags)
end

-- https://wiki.openstreetmap.org/wiki/DE:Key:bicycle%20road
-- traffic_sign=DE:244,1020-30, https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:244
-- Also 'Kfz frei', https://commons.wikimedia.org/wiki/File:Zusatzzeichen_KFZ_frei.svg
local bicycleRoad_vehicleDestination = BikelaneCategory.new({
  id = 'bicycleRoad_vehicleDestination',
  desc = 'Bicycle road (DE: Fahrradstraße mit Anlieger/Kfz frei)' ..
      ' with vehicle access `destination`.',
  infrastructureExists = true,
  isBicycleRoad = true,
  implicitOneWay = false, -- 'oneway=assumed_no' because road is shared
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  bicycleSurface = 'strip',
  condition = function(tags)
    -- Subcategory when bicycle road allows vehicle traffic
    if bicycleRoad:is_active(tags) then
      local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)
      if contains_substring(traffic_sign, '1020-30') then
        return true
      end
      -- https://github.com/osmberlin/osm-traffic-sign-tool/issues/51#issuecomment-2969387929
      if contains_substring(traffic_sign, 'Kraftfahrzeuge-frei') or
        contains_substring(traffic_sign, 'Kfz-Verkehr frei') or
        contains_substring(traffic_sign, 'KFZ frei')
      then
        return true
      end
      if tags.vehicle == 'destination' or tags.motor_vehicle == 'destination' or
        tags.vehicle == 'yes' or tags.motor_vehicle == 'yes'
      then
        return true
      end
    end
  end
})

local FOOT_AND_CYCLEWAY_SHARED_HIGHWAYS = SET.set({ 'cycleway', 'path', 'footway', 'service', 'track' })

-- Case: 'Gemeinsamer Geh- und Radweg'
-- traffic_sign=DE:240, https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:240
local footAndCyclewayShared = BikelaneCategory.new({
  id = 'footAndCyclewayShared',
  desc = 'Shared bike and foot path (DE: Gemeinsamer Geh- und Radweg)',
  infrastructureExists = true,
  -- TODO: Find a way to have different defaults per variation…
  -- footAndCyclewayShared_adjoining           in landuse=residential 'implicit_yes' vs. outside 'implicit_yes'
  -- footAndCyclewayShared_isolated            in landuse=residential 'assumed_no'   vs. outside 'assumed_no'
  -- footAndCyclewayShared_adjoiningOrIsolated in landuse=residential 'implicit_yes' vs. outside 'implicit_yes'
  implicitOneWay = true, -- 'oneway=implicit_yes' because its 'shared lane'-like
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = false,
  bicycleSurface = 'whole_way',
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)

    -- Handle cycleway:SIDE=track (which becomes highway=cycleway)
    if tags.highway == 'cycleway' and tags.cycleway == 'track' and (tags.segregated == 'no' or contains_substring(traffic_sign, '240')) then
      return true
    end

    -- Only apply the following conditions on cycleway-like highways.
    -- This makes sure 'living_street' is not included in this category https://www.openstreetmap.org/way/25219816
    -- Example highway=service https://www.openstreetmap.org/way/440072364, https://www.openstreetmap.org/way/1154311563, https://www.openstreetmap.org/way/37760785, https://www.openstreetmap.org/way/201687946
    -- Example highway=track https://github.com/FixMyBerlin/radinfra.de/issues/13#issuecomment-3347262698
    -- REMINDER: Also check `categories/create_subcategories_adjoining_or_isolated.lua` and `derive_oneway.lua`; `service|track` required special treatment
    if FOOT_AND_CYCLEWAY_SHARED_HIGHWAYS[tags.highway] then
      if tags.segregated == 'no' and tags.bicycle == 'designated' and tags.foot == 'designated'  then
        return true
      end
      if tags.segregated == 'no' and tags.bicycle == 'yes' and tags.foot == 'yes'  then
        return true
      end
      if contains_substring(traffic_sign, '240') then
        return true
      end
    end
  end,
  process = function(tags)
    if tags.highway == 'service' then
      DESC.add_hint(tags, DESC.token('access_road'))
    end
    -- https://trafficsigns.osm-verkehrswende.org/DE?signs=DE:1026-38 'Land- und forstwirtschaftlicher Verkehr frei'
    -- See also https://github.com/FixMyBerlin/radinfra.de/issues/13#issuecomment-3352120626
    if tags.highway == 'track' or
      contains_substring(tags.traffic_sign, '1026-36') or contains_substring(tags.traffic_sign, '1026-37') or contains_substring(tags.traffic_sign, '1026-38') or
      contains_substring(tags.access, 'agricultural') or contains_substring(tags.motor_vehicle, 'agricultural') or contains_substring(tags.vehicle, 'agricultural') or
      contains_substring(tags.access, 'forestry') or contains_substring(tags.motor_vehicle, 'forestry') or contains_substring(tags.vehicle, 'forestry')
    then
      DESC.add_hint(tags, DESC.token('shared_agricultural'))
    end
    return tags
  end
})
local footAndCyclewayShared_adjoining, footAndCyclewayShared_isolated, footAndCyclewayShared_adjoiningOrIsolated = create_subcategories_adjoining_or_isolated(footAndCyclewayShared)

-- Case: 'Getrennter Rad- und Gehweg'
-- traffic_sign=DE:241-30, https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:241-30
-- traffic_sign=DE:241-31, https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:241-31

-- The footway right next to the way on `side` (`traffic_mode:<side>=foot`) without a separation there
-- (a given separation has to be 'no'): the cycle half of a segregated foot and cycle path mapped as two lines.
---@param tags table
---@param side 'left'|'right'
local function foot_next_to_it(tags, side)
  local separation = SANITIZE_ROAD_TAGS.separation[side](tags)
  local separation_condition = true
  if separation ~= nil then
    separation_condition = separation == 'no'
  end
  return SANITIZE_ROAD_TAGS.traffic_mode[side](tags) == 'foot' and separation_condition
end

local footAndCyclewaySegregated = BikelaneCategory.new({
  id = 'footAndCyclewaySegregated',
  desc = 'Shared bike and foot path (DE: Getrennter Geh- und Radweg)',
  infrastructureExists = true,
  -- TODO: Find a way to have different defaults per variation and by location…
  -- footAndCyclewaySegregated_adjoining           in landuse=residential 'implicit_yes' vs. outside 'assumed_no' (Landstraße)
  -- footAndCyclewaySegregated_isolated            in landuse=residential 'assumed_no'   vs. outside 'assumed_no'
  -- footAndCyclewaySegregated_adjoiningOrIsolated in landuse=residential 'implicit_yes' vs. outside 'assumed_no'
  implicitOneWay = true, -- 'oneway=implicit_yes' because its 'shared lane'-like
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = false,
  bicycleSurface = 'whole_way',
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)

    -- Handle cycleway:SIDE=track (which becomes highway=cycleway)
    if tags.highway == 'cycleway' and tags.cycleway == 'track' and (tags.segregated == 'yes' or contains_substring(traffic_sign, '241')) then
      return true
    end

    -- Only apply the following conditions on cycleway-like highways.
    -- This makes sure direct tagging on other highways classes does not match this category.
    if tags.highway == 'cycleway' or tags.highway == 'path' or tags.highway == 'footway' then
      if tags.segregated == 'yes' and tags.bicycle == 'designated' and tags.foot == 'designated' then
          return true
      end
      if tags.segregated == 'yes' and tags.bicycle == 'yes' and tags.foot == 'yes'  then
        return true
      end

      if contains_substring(traffic_sign, '241') and tags.highway ~= 'footway' then
        return true
      end
    end

    -- Edge case: https://www.openstreetmap.org/way/1319011143#map=18/52.512226/13.288552
    -- No traffic_sign but mapper decided to map foot- and bike lane as separate geometry
    -- We check for traffic_mode:<side>=foot on either side: ways are drawn in the riding direction,
    -- so a one-way cycleway cannot be reversed to put the footway on its right.
    -- Eg. traffic_mode:left=foot https://www.openstreetmap.org/way/1196160658
    -- But in some cases, it is OK to map traffic_mode:<side>=foot but there is a separation.
    -- Those cases are not `footAndCyclewaySegregated`. So if a separation is given on that side, it has to be 'no'.
    -- Eg. https://www.openstreetmap.org/way/244549219
    if tags.highway == 'cycleway' and (foot_next_to_it(tags, 'right') or foot_next_to_it(tags, 'left')) then
      return true
    end
  end
})
local footAndCyclewaySegregated_adjoining, footAndCyclewaySegregated_isolated, footAndCyclewaySegregated_adjoiningOrIsolated = create_subcategories_adjoining_or_isolated(footAndCyclewaySegregated)

-- Case: 'Gehweg, Fahrrad frei'
-- traffic_sign=DE:1022-10 'Fahrrad frei', https://wiki.openstreetmap.org/wiki/DE:Tag:traffic_sign=DE:239
local footwayBicycleYes = BikelaneCategory.new({
  id = 'footwayBicycleYes',
  desc = 'Footway / Sidewalk with explicit allowance for bicycles (`bicycle=yes`) (DE: Gehweg, Fahrrad frei)',
  infrastructureExists = true,
  -- TODO: Find a way to have different defaults per variation and by location…
  -- footwayBicycleYes_adjoining           in landuse=residential 'implicit_yes' vs. outside 'assumed_no' (Landstraße)
  -- footwayBicycleYes_isolated            in landuse=residential 'assumed_no'   vs. outside 'assumed_no'
  -- footwayBicycleYes_adjoiningOrIsolated in landuse=residential 'implicit_yes' vs. outside 'assumed_no'
  implicitOneWay = true, -- 'oneway=implicit_yes' because its 'shared lane'-like
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = false,
  bicycleSurface = 'whole_way',
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    -- 1. Check highway type: has to be footway or path
    if tags.highway ~= 'footway' and tags.highway ~= 'path' then
      return
    end

    -- 2. Check bicycle access: has to have bicycle=yes or the right traffic sign
    local has_bicycle_access = tags.bicycle == 'yes' or contains_substring(sanitize_traffic_sign(tags.traffic_sign), '1022-10')
    if not has_bicycle_access then
      return
    end

    -- 3. Handle mtb:scale conditions
    if tags['mtb:scale'] ~= nil then
      -- Clean up the value by removing +, -, and spaces
      local cleanedValue = string.gsub(tags['mtb:scale'], '[%+%-%s]', '')
      local numericValue = tonumber(cleanedValue)

      -- If conversion fails (e.g., 'unknown', 'not_string'), exit the category
      if numericValue == nil then
        return
      end

      -- mtb:scale > 1 is a strong indicator for path' that we do not want to show.
      -- We do allow '0', '1' though, because those are OKish to use and sometimes mapped on 'regular' footways.
      if numericValue > 1 then
        return
      end

      -- When mtb:scale is present, we need either traffic_sign or is_sidepath
      if tags.traffic_sign == nil and tags.is_sidepath == nil then
        return
      end
    end

    return true
  end
})
local footwayBicycleYes_adjoining, footwayBicycleYes_isolated, footwayBicycleYes_adjoiningOrIsolated = create_subcategories_adjoining_or_isolated(footwayBicycleYes)

local CYCLEWAY_SEPARATED_SIGN_HIGHWAYS = SET.set({
  'living_street',
  'pedestrian',
  'service',
  'track',
  'bridleway',
  'path',
  'footway',
  'cycleway',
})

-- Handle different cases for separated bikelanes ('baulich abgesetzte Radwege')
-- The sub-tagging specifies if the cycleway is part of a road or a separate way.
-- This part relies heavly on the `is_sidepath` tagging.
local cyclewaySeparated = BikelaneCategory.new({
  id = 'cycleway',
  desc = '',
  infrastructureExists = true,
  -- TODO: Find a way to have different defaults per variation and by location…
  -- cyclewaySeparated_adjoining           in landuse=residential 'implicit_yes' vs. outside 'assumed_no' (Landstraße)
  -- cyclewaySeparated_isolated            in landuse=residential 'assumed_no'   vs. outside 'assumed_no'
  -- cyclewaySeparated_adjoiningOrIsolated in landuse=residential 'implicit_yes' vs. outside 'assumed_no'
  implicitOneWay = false, -- 'oneway=assumed_no' because its 'track'-like and `oneway=yes` (more commonly tagged in cities) is usually explicit
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = false,
  bicycleSurface = 'whole_way',
  condition = function(tags)
    -- CASE: GUARD Centerline 'lane'
    -- Needed for places like https://www.openstreetmap.org/way/964589554 which have the traffic sign but are not separated.
    if tags.cycleway == 'lane' or is_own_line_with_lane_type_only(tags) then return false end

    -- CASE: GUARD Crossing
    -- Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    -- CASE: Centerline
    if tags.highway == 'cycleway' then
      -- cycleway=track, https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=track
      -- cycleway=opposite_track, https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=opposite_track
      if tags.cycleway == 'track' or tags.cycleway == 'opposite_track' then return true end

      -- is_sidepath=yes|no: the sub-categories split this into adjoining and isolated.
      if tags.is_sidepath then return true end

      -- cycleway=sidepath, https://wiki.openstreetmap.org/wiki/Tag:cycleway=sidepath
      -- Only separately mapped ways: a side object of a road (parent_road) with `cycleway:<side>=sidepath`
      -- has no known meaning and stays unclear. Tags only, not category_is_sidepath, for the same reason.
      if not tags.parent_road and SIDEPATH.is_tagged_as_sidepath(tags) then return true end
    end

    -- CASE: Unsigned cycleway ('anderer Radweg')
    -- `highway=cycleway` with an explicit `traffic_sign=none` is a cycleway without a mandatory-use sign.
    -- Shared and segregated foot paths are matched by the categories before this one.
    -- A lane between the car lanes ('Angstweiche', `cycleway:lanes=no|no|lane|no`) that is also tagged
    -- on the road side is `cyclewayOnHighwayBetweenLanes`; skip its side object like `needsClarification` does.
    if tags.highway == 'cycleway' and sanitize_traffic_sign(tags.traffic_sign) == 'none'
        and not has_cycleway_on_highway_between_lanes_conditions(tags) then
      return true
    end

    -- CASE: Everything that has a traffic sign DE:237
    -- 'Radweg', https://wiki.openstreetmap.org/wiki/DE:Tag:traffic%20sign=DE:237
    -- Sometimes users add a `traffic_sign=DE:237` right on the `highway=secondard` but it should be `cycleway:right:traffic_sign`
    -- We only allow the follow highway tags. This will still produce false positives but less so.
    -- And looking at the parent_road and left|right|nil|both tags for this is way to complex.
    -- adjoining:
    -- This could be PBLs 'Protected Bike Lanes'
    -- Eg https://www.openstreetmap.org/way/964476026
    -- Eg https://www.openstreetmap.org/way/278057274
    -- isolated:
    -- Case: 'frei geführte Radwege', dedicated cycleways that are not next to a road
    -- Eg https://www.openstreetmap.org/way/27701956
    local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)
    if CYCLEWAY_SEPARATED_SIGN_HIGHWAYS[tags.highway] and contains_substring(traffic_sign, '237') then
      return true
    end
  end
})
local cyclewaySeparated_adjoining, cyclewaySeparated_isolated, cyclewaySeparated_adjoiningOrIsolated = create_subcategories_adjoining_or_isolated(cyclewaySeparated)

-- Helper function to detect crossing pattern (reused in category, guard, and todo)
---@param tags OsmTags The tags to check
---@return boolean
is_crossing_pattern = function(tags)
  if tags.highway == 'cycleway' and tags.cycleway == 'lane' and tags.lane == 'crossing' then
    return true
  end
  if tags.highway == 'cycleway'
    and (tags.cycleway == 'crossing' or tags.cycleway == 'traffic_island')
  then
    return true
  end
  if tags.highway == 'path'
    and (tags.path == 'crossing' or tags.path == 'traffic_island')
    and (tags.bicycle == 'yes' or tags.bicycle == 'designated')
  then
    return true
  end
  if tags.highway == 'footway'
    and (tags.footway == 'crossing' or tags.footway == 'traffic_island')
    and (tags.bicycle == 'yes' or tags.bicycle == 'designated')
  then
    return true
  end
  return false
end

-- Examples https://github.com/FixMyBerlin/tilda-geo/issues/23
local crossing = BikelaneCategory.new({
  id = 'crossing',
  desc = 'Crossings with relevance for bicycles.' ..
      ' There is no split into more specific infrastrucute categories for now.',
  infrastructureExists = true,
  implicitOneWay = true, -- 'oneway=implicit_yes' but actually unknown so lets be cautions
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    -- Filter out crossings longer than 100m (they should be needsClarification)
    if tags._length ~= nil and tags._length > 100 then
      return false
    end
    return is_crossing_pattern(tags)
  end
})

local cyclewayLink = BikelaneCategory.new({
  id = 'cyclewayLink',
  desc = 'A non-infrastrucute category.' ..
      ' `cycleway=link` is used to connect the road network for routing use cases' ..
      ' when no physical infrastructure is present.',
  infrastructureExists = true,
  implicitOneWay = true, -- 'oneway=implicit_yes' but actually unknown so lets be cautions
  implicitOneWayConfidence = 'low',
  condition = function(tags)
    if tags.highway == 'cycleway' and tags.cycleway == 'link' then
      return true
    end
  end
})

-- Case: Unkown 'lane' – 'Radfahrstreifen' OR 'Schutzstreifen'
-- We use this category below to make it more precise checking `advisory` or `exclusive`.
-- https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=lane
-- https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=opposite_lane
-- https://wiki.openstreetmap.org/wiki/Key:cycleway:lane
-- https://wiki.openstreetmap.org/wiki/Lanes#Crossing_with_a_designated_lane_for_bicycles
local cyclewayOnHighway_advisoryOrExclusive = BikelaneCategory.new({
  id = 'cyclewayOnHighway_advisoryOrExclusive',
  desc = 'Bicycle infrastrucute on the highway, right next to motor vehicle traffic.' ..
      ' This category is split into subcategories for advisory (DE: Schutzstreifen)' ..
      ' and exclusive lanes (DE: Radfahrstreifen).',
  infrastructureExists = true,
  onParentRoad = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'lane'-like
  implicitOneWayConfidence = 'medium',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    if tags.highway == 'cycleway' then
      -- 'Angstweichen' (`cyclewayOnHighwayBetweenLanes`) are a special case where the cycleway is part of the road which is tagged using one of their `*:lanes` schema.
      -- Those get usually dual(!) tagged as `cycleway:right=lane` to make the 'Angstweiche' 'visible' to routing.
      -- For this category, we skip the dual tagging BUT still want to capture cases where there is BOTH, an actual `lane` ('Schutzstreifen') as well as a 'Angstweiche'.
      -- We only acccept double infra when we have both, '|lane|' (the 'Angstweiche') as well a a suffix '|lane' (the 'Schutzstreifen').
      -- Note: `tags.lanes` is `cycleway:lanes` but unnested whereas `bicycle:lanes` does not get unnested.
      if has_cycleway_on_highway_between_lanes_conditions(tags) then
        if contains_substring(tags.lanes, '|lane|') and not osm2pgsql.has_suffix(tags.lanes, '|lane') then
          return false
        end
        if tags._parent ~= nil and contains_substring(tags._parent['bicycle:lanes'], '|designated|') and not osm2pgsql.has_suffix(tags._parent['bicycle:lanes'], '|designated') then
          return false
        end

        -- When both infra are given ('Radfahrstreifen in Mittellage' (RiM)) as well as 'Schutzstreifen', we take the `cyclway:SIDE:width` for the 'Schutzstreifen'.
        -- But if that is missing, we look into the `width:lanes` and take the value from there if present.
        local source_width = tags._parent and extract_value_from_lanes.extract_last_value_from_lanes(tags._parent['width:lanes'])
        tags.width = tags.width or source_width
      end

      -- Regular case
      if tags.cycleway == 'lane' or tags.cycleway == 'opposite_lane' then
        return true
      end

      if is_own_line_with_lane_type_only(tags) then return true end
    end
  end
})

-- Case: 'Schutzstreifen'
-- https://wiki.openstreetmap.org/wiki/DE:Key:cycleway:lane
local cyclewayOnHighway_advisory = BikelaneCategory.new({
  id = 'cyclewayOnHighway_advisory',
  desc = 'Bicycle infrastructure on the highway, right next to motor vehicle traffic.' ..
      ' For advisory lanes (DE: Schutzstreifen).',
  infrastructureExists = true,
  onParentRoad = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'lane'-like
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    if cyclewayOnHighway_advisoryOrExclusive:is_active(tags) then
      if tags['lane'] == 'advisory' then
        return true -- DE: Schutzstreifen
      end
    end
  end,
  process = function(tags)
    -- Advisory lanes have no traffic sign. A DE:237 next to a dashed line has no legal effect,
    -- the lane stays an advisory lane (https://github.com/FixMyBerlin/radinfra.de/issues/12).
    local has_traffic_sign = tags.traffic_sign or tags['traffic_sign:both']
      or tags['traffic_sign:forward'] or tags['traffic_sign:backward']
    if not has_traffic_sign then
      tags.traffic_sign = 'never'
    end
    return tags
  end
})

-- Case: 'Radfahrstreifen'
-- https://wiki.openstreetmap.org/wiki/DE:Key:cycleway:lane
local cyclewayOnHighway_exclusive = BikelaneCategory.new({
  id = 'cyclewayOnHighway_exclusive',
  desc = 'Bicycle infrastrucute on the highway, right next to motor vehicle traffic.' ..
      ' For exclusive lanes (DE: Radfahrstreifen).',
  infrastructureExists = true,
  onParentRoad = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'lane'-like
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    if cyclewayOnHighway_advisoryOrExclusive:is_active(tags) then
      if tags['lane'] == 'exclusive' then
        return true -- DE: Radfahrstreifen
      end
    end
  end
})

-- Case: Marked shared lane only (`cycleway=shared_lane` — sharrows / anteilig genutzter Fahrstreifen).
-- NOT general Mischverkehr on the carriageway; that is routing category `mixedTrafficMotor`.
-- https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=shared_lane
local sharedMotorVehicleLane = BikelaneCategory.new({
  id = 'sharedMotorVehicleLane',
  desc = 'Marked shared motor-vehicle lane (DE: anteilig genutzter Fahrstreifen / Sharrows) via cycleway=shared_lane.',
  infrastructureExists = true,
  sharedWithMotorTraffic = true,
  -- 'oneway=implicit_yes': TILDA makes one row per side of the road, also for `cycleway=shared_lane`
  -- without a side, which means the same as `cycleway:both` (on a oneway road only the right side).
  -- Each row is the motor vehicle lane of its side and runs in one direction, so a two-way road gets
  -- two rows, one per direction. `cycleway:<side>:oneway` is rarely tagged for this infrastructure
  -- (Germany, 2026-10: 3 % of the sides, almost only the defaults).
  implicitOneWay = true,
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  bicycleSurface = 'strip',
  condition = function(tags)
    if tags.highway == 'cycleway' and tags.cycleway == 'shared_lane' then
      return true
    end
  end
})

-- There are edge cases to be treated here, but the are related to cycleway:SIDE=lane, so the are documented at `cyclewayOnHighway_advisoryOrExclusive`
-- https://wiki.openstreetmap.org/wiki/Forward_&_backward,_left_&_right
-- https://wiki.openstreetmap.org/wiki/Lanes#Crossing_with_a_designated_lane_for_bicycles
local cyclewayOnHighwayBetweenLanes = BikelaneCategory.new({
  id = 'cyclewayOnHighwayBetweenLanes',
  desc = 'Bike lane between motor vehicle lanes, mostly on the left of a right turn lane. (DE: Radweg in Mittellage)',
  infrastructureExists = true,
  onParentRoad = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'lane'-like
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    if tags._side == 'self' then
      if contains_substring(tags['cycleway:lanes'], '|lane|') then
        return true
      end
      if contains_substring(tags['bicycle:lanes'], '|designated|') then
        return true
      end
    end
  end,
  process = function(tags)
    local width = extract_value_from_lanes.extract_value_from_lanes('width:lanes', tags)
    if width then
      tags.width = width
    end

    local surface = extract_value_from_lanes.extract_value_from_lanes('surface:lanes', tags)
    if surface then
      tags.surface = surface
    end

    local surface_colour = extract_value_from_lanes.extract_value_from_lanes('surface:colour:lanes', tags)
    if surface_colour then
      tags['surface:colour'] = surface_colour
    end

    local smoothness = extract_value_from_lanes.extract_value_from_lanes('smoothness:lanes', tags)
    if smoothness then
      tags.smoothness = smoothness
    end

    local source_width = extract_value_from_lanes.extract_value_from_lanes('source:width:lanes', tags)
    if source_width then
      tags['source:width'] = source_width
    end

    local traffic_sign = extract_value_from_lanes.extract_value_from_lanes('traffic_sign:lanes', tags)
    tags.traffic_sign = traffic_sign or 'never'

    return tags
  end
})

-- We exclude separation that signals that the cycleway is not on the street but on the sidewalk
local PHYSICAL_SEPARATION_VALUES = SET.set({
  'bollard', 'flex_post', 'vertical_panel', 'studs', 'bump', 'planter', 'fence', 'jersey_barrier', 'guard_rail'
})

local cyclewayOnHighwayProtected = BikelaneCategory.new({
  id = 'cyclewayOnHighwayProtected',
  desc = 'Protected bikelanes (PBL) e.g. bikelanes with physical separation from motorized traffic.',
  infrastructureExists = true,
  onParentRoad = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its still 'lane'-like and wider RVA would likely be tagged explicitly
  implicitOneWayConfidence = 'medium',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    -- Only target sidepath like ways
    if not SIDEPATH.category_is_sidepath(tags) then return false end
    -- PBLs are mapped as `cycleway:<side>=lane|track` (becomes `highway=cycleway`) or as a separate `highway=cycleway`
    -- (or `highway=path` + `bicycle=designated`), never on a sidewalk (`sidewalk:<side>=*` becomes `highway=footway`)
    -- or other highways
    local is_cycleway = tags.highway == 'cycleway'
    local is_designated_path = tags.highway == 'path' and tags.bicycle == 'designated'
    if not is_cycleway and not is_designated_path then return false end
    -- 'Schutzstreifen' cannot be PBLs
    if tags['lane'] == 'advisory' then return false end
    -- Share busways should not be PBLs
    if tags.cycleway == 'share_busway' or tags.cycleway == 'opposite_share_busway' then return false end

    -- The second left/right (`separation:left`, `traffic_mode:left`) is relative to the riding direction.
    -- The carriageway usually lies left of the lane but right of it e.g. for `cycleway:left` on `oneway=yes`.
    local road_side, far_side = carriageway_side(tags)

    ---@param side 'left'|'right'
    local function physically_separated(side)
      return PHYSICAL_SEPARATION_VALUES[SANITIZE_ROAD_TAGS.separation[side](tags)] ~= nil
    end
    local motor_vehicle_on_far_side = SANITIZE_ROAD_TAGS.traffic_mode[far_side](tags) == 'motor_vehicle'

    -- A way of its own with the footway right next to it on the far side lies in the side space ('Seitenraum'):
    -- the cycle half of a segregated foot and cycle path mapped as two lines, also with bollards or parking
    -- towards the road. A PBL is on the carriageway and has the kerb on that side.
    -- Road sides (`cycleway:<side>=*`) are always on the road and keep their reading.
    local is_road_side = tags._side == 'left' or tags._side == 'right'
    -- `highway=cycleway` only, as the two-line branch of `footAndCyclewaySegregated`
    if not is_road_side and is_cycleway and foot_next_to_it(tags, far_side) then
      return false
    end

    -- Has to have physical separation towards the carriageway
    if physically_separated(road_side) then
      -- But not in edge cases, when the separation protects a cyclewayOnHighwayBetweenLanes, see https://www.openstreetmap.org/way/80706109/history
      if motor_vehicle_on_far_side then
        return false
      end
      -- But not when `segregated` is present, as it indicates infrastructure that is
      -- not on the road ('Seitenraum'), in which case the separation condition does not apply
      if tags.segregated ~= nil then
        return false
      end
      return true
    end

    -- Parked cars are treated as physical separation when between the bikelane and the carriageway
    if SANITIZE_ROAD_TAGS.traffic_mode[road_side](tags) == 'parking' then
      -- But not when `segregated` is present, as it indicates infrastructure that is
      -- not on the road ('Seitenraum'), in which case the parking condition does not apply
      if tags.segregated ~= nil then
        return false
      end
      return true
    end

    -- Motor traffic on the other side (e.g. a lane between two motor vehicle lanes) needs physical separation there
    if motor_vehicle_on_far_side and physically_separated(far_side) then
      return true
    end
  end
})

-- Wiki https://wiki.openstreetmap.org/wiki/DE:Tag:cycleway=share_busway
-- 'Fahrrad frei' traffic_sign=DE:245,1022-10
--   - https://trafficsigns.osm-verkehrswende.org/?signs=DE%3A245%7CDE%3A1022-10
-- 'Fahrrad frei, Taxi frei' traffic_sign=DE:245,1022-10,1026-30
--   - https://trafficsigns.osm-verkehrswende.org/?signs=DE%3A245%7CDE%3A1022-10%7CDE%3A1026-30
-- 'Fahrrad & Mofa frei' traffic_sign=DE:245,1022-14
local sharedBusLaneBusWithBike = BikelaneCategory.new({
  id = 'sharedBusLaneBusWithBike',
  desc = 'Bus lane with explicit allowance for bicycles (`cycleway=share_busway`).' ..
      ' (DE: Bussonderfahrstreifen mit Fahrrad frei)',
  infrastructureExists = true,
  sharedWithMotorTraffic = true,
  sharedWithBuses = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'shared lane'-like
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    -- We only apply this category on the transformed geometries, not on `_side=self`
    if tags.highway ~= 'cycleway' then return end

    local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)
    local parentTrafficSign = tags._parent and sanitize_traffic_sign(tags._parent.traffic_sign)
    if tags.cycleway == 'share_busway' or
      tags.cycleway == 'opposite_share_busway' or
      osm2pgsql.has_prefix(traffic_sign, 'DE:245') and (contains_substring(traffic_sign, '1022-10') or contains_substring(traffic_sign, '1022-14')) or
      osm2pgsql.has_prefix(parentTrafficSign, 'DE:245') and (contains_substring(parentTrafficSign, '1022-10') or contains_substring(parentTrafficSign, '1022-14'))
    then
      return true
    end
  end,
  process = function(tags)
    -- The transformation does not copy the traffic sign but in this case, we want the road traffic sign as part of the bike infra
    local traffic_sign_results = derive_traffic_signs(tags._parent)
    tags.traffic_sign = tags.traffic_sign or traffic_sign_results.traffic_sign
    tags['traffic_sign:forward'] = tags['traffic_sign:forward'] or traffic_sign_results['traffic_sign:forward']
    tags['traffic_sign:backward'] = tags['traffic_sign:backward'] or traffic_sign_results['traffic_sign:backward']
    return tags
  end
})

-- Traffic sign traffic_sign=DE:237,1024-14
--   - https://trafficsigns.osm-verkehrswende.org/?signs=DE%3A237%7CDE%3A1024-14
-- OSM Verkehrswende Recommended Tagging is too complex for now, we mainly look at the traffic_sign
-- and the few uses of `cycleway:right:lane=share_busway`.
--   - 81 in DE https://taginfo.geofabrik.de/europe:germany/tags/cycleway%3Aright%3Alane=share_busway#overview
--   - 87 overall https://taginfo.openstreetmap.org/tags/cycleway%3Aright%3Alane=share_busway#overview
--   - 1 overall for left https://taginfo.openstreetmap.org/tags/cycleway%3Aleft%3Alane=share_busway#overview
local sharedBusLaneBikeWithBus = BikelaneCategory.new({
  id = 'sharedBusLaneBikeWithBus',
  desc = 'Bicycle lane with explicit allowance for buses.' ..
      ' (DE: Radfahrstreifen mit Freigabe Busverkehr)',
  infrastructureExists = true,
  sharedWithMotorTraffic = true,
  sharedWithBuses = true,
  implicitOneWay = true, -- 'oneway=implicit_yes', its 'shared lane'-like
  implicitOneWayConfidence = 'high',
  copySurfaceSmoothnessFromParent = true,
  condition = function(tags)
    -- GUARD: Exclude crossings (they should be handled by crossing category or needsClarification)
    if is_crossing_pattern(tags) then return false end

    -- We only apply this category on the transformed geometries, not on `_side=self`
    if tags.highway ~= 'cycleway' then return end

    -- We check for the traffic sign '1024-14 Bus frei' or '1026-32 Linienverkehr frei'
    local traffic_sign = sanitize_traffic_sign(tags.traffic_sign)
    local parentTrafficSign = tags._parent and sanitize_traffic_sign(tags._parent.traffic_sign)
    if tags.lane == 'share_busway' or
      osm2pgsql.has_prefix(traffic_sign, 'DE:237') and (contains_substring(traffic_sign, '1024-14') or contains_substring(traffic_sign, '1026-32')) or
      osm2pgsql.has_prefix(parentTrafficSign, 'DE:237') and (contains_substring(parentTrafficSign, '1024-14') or contains_substring(parentTrafficSign, '1026-32'))
    then
      return true
    end
  end,
  process = function(tags)
    -- The transformation does not copy the traffic sign but in this case, we want the road traffic sign as part of the bike infra
    tags.traffic_sign = tags.traffic_sign or (tags._parent and tags._parent.traffic_sign)
    return tags
  end
})


-- This is where we collect bike lanes that do not have sufficient tagging to be categorized well.
-- They are in OSM, but they need to be improved, which we show in the UI.
-- GOTCHA:
-- This category will also collect all transformed geometries that had any `cycleway:*` tag.
-- This can include false translformations like when someone tagged `cycleway:separation:right=foo` which will create a transformed object
-- (which we 'see' as an `highway=cycleway`) for both sides (based on `cycleway:NIL` being recognized as `cycleway:both`).
local needsClarification = BikelaneCategory.new({
  id = 'needsClarification',
  desc = 'Bike infrastructure that we cannot categories properly due to missing or ambiguous tagging.' ..
      ' Check the `todos` property on hints on how to improve the tagging.',
  infrastructureExists = true,
  implicitOneWay = false, -- 'oneway=assumed_no' when it is actually unknown, but `oneway=yes` is more likely explictly tagged that `oneway=no`
  implicitOneWayConfidence = 'low',
  copySurfaceSmoothnessFromParent = false,
  condition = function(tags)
    -- HACK: `cyclewayOnHighwayBetweenLanes` is detected on the `self` object, so we need to filter out the sides here
    -- To fix this properly we would need to double classify objects
    if has_cycleway_on_highway_between_lanes_conditions(tags) then
      return false
    end

    if tags.cycleway == 'shared' then
      -- We handle this as a campaign now because it is very likely not infrastructure
      return false
    end

    if tags.highway == 'cycleway' then
      return true
    end

    if tags.highway == 'path' and tags.bicycle == 'designated' then
      -- Handle exclusive cycleways that are misstagged as path.
      -- But exclude those MTB path that are not relevant for a everyday cycle network.
      -- NOTE: We could allow some cases later (if needed) when certain traffic_sigsn are present.
      -- See https://github.com/FixMyBerlin/radinfra.de/issues/14
      --
      -- The todo `unexpected_highway_path` shares `is_mtb_path`.
      if tags.foot == 'no' then
        if is_mtb_path(tags) then
          return false
        end

        return true
      end
      return true
    end

    if tags.highway == 'footway' and tags.bicycle == 'designated' then
      return true
    end
  end
})

-- The order specifies the precedence; first one with a result win.
local categoryDefinitions = {
  dataNo,
  isSeparate,
  implicitOneWay,
  cyclewayOnHighwayProtected,
  cyclewayLink,
  crossing,
  bicycleRoad_vehicleDestination,
  bicycleRoad, -- has to come after `bicycleRoad_vehicleDestination`
  sharedBusLaneBikeWithBus,
  sharedBusLaneBusWithBike,
  pedestrianAreaBicycleYes,
  sharedMotorVehicleLane,
  -- Detailed tagging cases
  cyclewayOnHighwayBetweenLanes,
  footAndCyclewayShared_adjoining,
  footAndCyclewayShared_isolated,
  footAndCyclewayShared_adjoiningOrIsolated,
  footAndCyclewaySegregated_adjoining,
  footAndCyclewaySegregated_isolated,
  footAndCyclewaySegregated_adjoiningOrIsolated,
  cyclewaySeparated_adjoining,
  cyclewaySeparated_isolated,
  cyclewaySeparated_adjoiningOrIsolated,
  cyclewayOnHighway_advisory,
  cyclewayOnHighway_exclusive,
  cyclewayOnHighway_advisoryOrExclusive,
  footwayBicycleYes_adjoining, -- after `cyclewaySeparated_*`
  footwayBicycleYes_isolated,
  footwayBicycleYes_adjoiningOrIsolated,
  -- Needs to be last
  needsClarification
}

---@param tags OsmTags
---@return BikelaneCategory|nil
local function categorize_bikelane(tags)
  for _, category in ipairs(categoryDefinitions) do
    if category:is_active(tags) then
      if category.process then
        category.process(tags)
      end
      return category
    end
  end
  return nil
end

return {
  categorize_bikelane = categorize_bikelane,
  bikelane_category = BikelaneCategory,
  is_crossing_pattern = is_crossing_pattern,
  is_own_cycling_facility = is_own_cycling_facility,
}
