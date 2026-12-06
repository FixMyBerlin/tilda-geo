local nodes = require('topics.trafficSigns.nodes')
local highways = require('topics.trafficSigns.highways')

function osm2pgsql.process_node(object)
  nodes(object)
end

function osm2pgsql.process_way(object)
  highways(object)
end
