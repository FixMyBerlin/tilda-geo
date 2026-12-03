-- The keys that hold a traffic sign value on a way or node.
-- Shared by the `malformed_traffic_sign` todo, its raw values for the MapRoulette
-- tag fix and the `trafficSigns` node filter, so all of them read the same keys.
local TRAFFIC_SIGN_KEYS = { 'traffic_sign', 'traffic_sign:both', 'traffic_sign:forward', 'traffic_sign:backward' }

return TRAFFIC_SIGN_KEYS
