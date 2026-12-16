import type { MapDataSource } from '../types'

export type SourcesParkingLarsId =
  | 'lars_parking'
  | 'lars_parking_areas'
  | 'lars_parking_debug'
  | 'lars_parking_stats'

export const sourcesParkingLars: MapDataSource<SourcesParkingLarsId>[] = [
  {
    id: 'lars_parking',
    tileTables: null,
    tilesUrl:
      'https://vts.mapwebbing.eu/processing.parking_segments,processing.parking_segments_label/{z}/{x}/{y}.pbf',
    attributionHtml:
      '<a rel="noopener noreferrer" href="https://parkraum.osm-verkehrswende.org/" target="_blank">OSM-Parkraumanalyse</a>, © <a rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    licence: 'ODbL',
    maxzoom: 20,
    minzoom: 4,
    promoteId: 'id',
    osmIdConfig: { osmType: 'osm_type', osmId: 'osm_id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'highway_name' },
        { key: 'highway' },
        { key: 'parking' },
        { key: 'capacity_status' },
        { key: 'orientation' },
        { key: 'position' },
        { key: 'capacity' },
        { key: 'source_capacity', hideIfEmpty: true }, // unfortunatelly it is always present so we "hide" it for some cases with a "-" translation
        { key: 'length' },
        { key: 'highway_width_proc_effective' },
        { key: 'surface' },
        { key: 'operator_type' },
      ],
      editors: [
        {
          name: 'Parklinien Editor',
          urlTemplate: 'https://tordans.github.io/parking-lanes/#{zoom}/{latitude}/{longitude}',
        },
      ],
    },
  },
  {
    id: 'lars_parking_debug',
    tileTables: null,
    tilesUrl: `https://vts.mapwebbing.eu/${[
      'processing.buffer_amenity_parking_points',
      'processing.buffer_amenity_parking_poly',
      // 'processing.buffer_area_highway', // this is just to cut out fragments, nothing to show
      'processing.buffer_driveways',
      'processing.buffer_highways',
      'processing.buffer_kerb_intersections',
      'processing.buffer_obstacle',
      'processing.buffer_pedestrian_crossings',
      'processing.buffer_pt_bus',
      'processing.buffer_pt_tram',
      'processing.buffer_ramps',
    ].join(',')}/{z}/{x}/{y}.pbf`,
    attributionHtml:
      '<a rel="noopener noreferrer" href="https://parkraum.osm-verkehrswende.org/" target="_blank">OSM-Parkraumanalyse</a>, © <a rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    licence: 'ODbL',
    maxzoom: 22,
    minzoom: 4,
    promoteId: undefined,
    osmIdConfig: undefined,
    directionArrows: false,
    inspector: { enabled: false }, // Those layers have no properties anyways
  },
  {
    id: 'lars_parking_areas',
    tileTables: null,
    tilesUrl: 'https://vts.mapwebbing.eu/processing.parking_poly/{z}/{x}/{y}.pbf',
    attributionHtml:
      '<a rel="noopener noreferrer" href="https://parkraum.osm-verkehrswende.org/" target="_blank">OSM-Parkraumanalyse</a>, © <a rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    licence: 'ODbL',
    promoteId: 'osm_id',
    maxzoom: 22,
    minzoom: 4,
    osmIdConfig: { osmType: 'osm_type', osmId: 'osm_id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'parking' },
        { key: 'access' },
        { key: 'operator_type' },
        { key: 'capacity', hideIfEmpty: true },
        { key: 'building', hideIfEmpty: true },
        { key: 'fee', hideIfEmpty: true },
        { key: 'markings', hideIfEmpty: true },
        { key: 'orientation', hideIfEmpty: true },
        { key: 'surface', hideIfEmpty: true },
        { key: 'description', hideIfEmpty: true },
      ],
      editors: [
        {
          name: 'Parkplätze Editor',
          urlTemplate:
            'https://mapcomplete.osm.be/parkings.html?z={zoom}&lat={latitude}&lon={longitude}&language=de#{long_osm_type}/{osm_id}',
        },
      ],
    },
  },
  {
    id: 'lars_parking_stats',
    tileTables: null,
    tilesUrl: 'https://vts.mapwebbing.eu/processing.boundaries_stats/{z}/{x}/{y}.pbf',
    attributionHtml:
      '<a rel="noopener noreferrer" href="https://parkraum.osm-verkehrswende.org/" target="_blank">OSM-Parkraumanalyse</a>, © <a rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
    licence: 'ODbL',
    maxzoom: 22,
    minzoom: 4,
    promoteId: 'id',
    osmIdConfig: undefined,
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'name' },
        { key: 'admin_level' },
        { key: 'done_percent' },
        { key: 'sum_km' },
        { key: 'length_wo_dual_carriageway' },
        { key: 'lane_km' },
        { key: 'street_side_km' },
        { key: 'on_kerb_km' },
        { key: 'half_on_kerb_km' },
        { key: 'd_other_km' },
        { key: 'aera_sqkm' },
      ],
    },
  },
]
