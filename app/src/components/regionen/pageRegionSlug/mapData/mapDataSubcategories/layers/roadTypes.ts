/** The `road` values per color of the road styles; the legend entries filter by the same lists. */
export const roadTypes = {
  main: ['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link'],
  motor: ['motorway', 'motorway_link', 'trunk', 'trunk_link'],
  side: ['unclassified', 'residential_priority_road', 'unspecified_road'],
  residential: ['residential'],
  lowTraffic: ['living_street', 'bicycle_road', 'pedestrian'],
  service: [
    'service_road',
    'service_uncategorized',
    'service_alley',
    'service_driveway',
    'service_emergency_access',
    'service_parking_aisle',
  ],
}
