local SANITIZE_TAGS = require('topics.helper.sanitize_tags')

-- All sanitizers of the barriers result tags: shared ones first, then the barriers allowlists.
local SANITIZE_BARRIER_TAGS = {
  -- shared
  safe_string = SANITIZE_TAGS.safe_string,

  -- barriers
  railway = SANITIZE_TAGS.allowlist({
    key = 'railway',
    allowed = { 'rail', 'light_rail', 'tram', 'subway' },
  }),
  waterway = SANITIZE_TAGS.allowlist({
    key = 'waterway',
    allowed = { 'river', 'canal', 'stream', 'ditch', 'drain' },
  }),
  usage = SANITIZE_TAGS.allowlist({
    key = 'usage',
    allowed = { 'main', 'branch', 'industrial', 'military', 'tourism', 'test', 'leisure' },
  }),
  natural = SANITIZE_TAGS.allowlist({
    key = 'natural',
    allowed = { 'water', 'wetland' },
  }),
  bridge = SANITIZE_TAGS.allowlist({
    key = 'bridge',
    allowed = { 'yes', 'boardwalk', 'viaduct', 'movable', 'aqueduct', 'covered', 'cantilever', 'low_water_crossing' },
    ignored = { 'no' },
  }),
  tunnel = SANITIZE_TAGS.allowlist({
    key = 'tunnel',
    allowed = { 'culvert', 'yes', 'building_passage', 'flooded', 'avalanche_protector' },
    ignored = { 'no' },
  }),
  -- `barrier_lines` keeps only these classes; areas may carry any `highway` value.
  highway = SANITIZE_TAGS.allowlist({
    key = 'highway',
    allowed = { 'motorway', 'motorway_link', 'trunk', 'trunk_link' },
  }),
  aerodrome = SANITIZE_TAGS.allowlist({
    key = 'aerodrome',
    allowed = { 'international', 'regional', 'gliding', 'airsport', 'private' },
  }),
}

return SANITIZE_BARRIER_TAGS
