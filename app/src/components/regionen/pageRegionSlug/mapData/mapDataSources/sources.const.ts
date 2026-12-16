import { SIMPLIFY_MAX_ZOOM, SIMPLIFY_MIN_ZOOM } from '@/server/instrumentation/generalization.const'
import type { MapDataSource } from '../types'
import type { SourcesParkingLarsId } from './sourcesParkingLars.const'
import { sourcesParkingLars } from './sourcesParkingLars.const'
import type { SourcesParkingTildaId } from './sourcesParkingTilda.const'
import { sourcesParkingTilda } from './sourcesParkingTilda.const'

type TildaSourceId =
  | 'atlas_barriers'
  | 'atlas_bicycleParking'
  | 'atlas_bikelanes'
  | 'atlas_bikeroutes'
  | 'atlas_boundaries'
  | 'atlas_landuse'
  | 'atlas_places'
  | 'atlas_poiClassification'
  | 'atlas_publicTransport'
  | 'atlas_roads'
  | 'atlas_roadsPathClasses'
  | 'atlas_bikelanesPresence' // based on `roads`
  | 'atlas_bikeSuitability' // based on `roads`
  | 'atlas_trafficSigns'
  | 'atlas_todos_lines'
  | 'tilda_highwayAreas'

// TODO type MapDataConfigSourcesIds = typeof sources[number]['id']
export type SourcesId = SourcesParkingLarsId | SourcesParkingTildaId | TildaSourceId

export const sources: MapDataSource<SourcesId>[] = [
  ...sourcesParkingLars,
  ...sourcesParkingTilda,
  {
    id: 'atlas_boundaries',
    tileTables: ['boundaries', 'boundaryLabels'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'name' }, { key: 'admin_level' }],
    },
  },
  {
    id: 'atlas_bikelanes',
    tileTables: ['bikelanes'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'name' },
        { key: 'composit_parent_highway' },
        { key: 'category' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'operator_type', hideIfEmpty: true },
        { key: 'oneway' },
        { key: 'traffic_sign' },
        { key: 'width' },
        { key: 'bridge', hideIfEmpty: true },
        { key: 'covered', hideIfEmpty: true },
        { key: 'separation_left', hideIfEmpty: true },
        { key: 'buffer_left', hideIfEmpty: true },
        { key: 'marking_left', hideIfEmpty: true },
        { key: 'traffic_mode_left', hideIfEmpty: true },
        { key: 'separation_right', hideIfEmpty: true },
        { key: 'buffer_right', hideIfEmpty: true },
        { key: 'marking_right', hideIfEmpty: true },
        { key: 'traffic_mode_right', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'surface_color', hideIfEmpty: true },
        { key: 'description', hideIfEmpty: true },
        { key: 'length' },
        { key: 'composit_route_relations' },
        // Last: links to photos, not a property of the object.
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'atlas_bikeroutes',
    tileTables: ['bikeroutes'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'name' },
        { key: 'ref' },
        { key: 'cycle_highway', hideIfEmpty: true },
        { key: 'operator' },
        { key: 'network' },
        { key: 'network_type', hideIfEmpty: true },
        { key: 'roundtrip', hideIfEmpty: true },
        { key: 'cycle_network_key', hideIfEmpty: true },
        { key: 'distance', hideIfEmpty: true },
        { key: 'symbol_description', hideIfEmpty: true },
        { key: 'colours', hideIfEmpty: true },
        // { key: 'osmc:symbol', hideIfEmpty: true }, // We need a decoder https://hiking.waymarkedtrails.org/osmc_symbols.html, https://wiki.openstreetmap.org/wiki/DE:Key:osmc:symbol#G%C3%BCltige_Werte_f%C3%BCr_die_jeweiligen_Komponenten
        { key: 'wikipedia', hideIfEmpty: true },
        { key: 'website', hideIfEmpty: true },
        { key: 'route_description', hideIfEmpty: true },
      ],
    },
  },
  {
    id: 'atlas_roads',
    tileTables: ['roads'],
    minzoom: 8,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        // Same as 'roadsPathClasses'
        { key: 'name' },
        { key: 'road' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'oneway' },
        { key: 'oneway_bicycle', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'surface_color', hideIfEmpty: true },
        { key: 'lit', hideIfEmpty: true },
        { key: 'composit_maxspeed' },
        { key: 'traffic_sign' },
        { key: 'width' },
        { key: 'length' },
        { key: 'description', hideIfEmpty: true },
        { key: 'composit_route_relations' },
        // Last: links to photos, not a property of the object.
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'tilda_highwayAreas',
    tileTables: ['highwayAreas'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'name' },
        { key: 'road' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'oneway', hideIfEmpty: true },
        { key: 'oneway_bicycle', hideIfEmpty: true },
        { key: 'lit', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'traffic_sign' },
        { key: 'width', hideIfEmpty: true },
        { key: 'bridge', hideIfEmpty: true },
        { key: 'tunnel', hideIfEmpty: true },
        { key: 'area' },
        { key: 'description', hideIfEmpty: true },
      ],
    },
  },
  {
    id: 'atlas_roadsPathClasses',
    tileTables: ['roadsPathClasses'],
    minzoom: 10,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        // Same as 'roads'
        { key: 'name' },
        { key: 'road' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'oneway' },
        { key: 'oneway_bicycle', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'surface_color', hideIfEmpty: true },
        { key: 'lit', hideIfEmpty: true },
        { key: 'composit_maxspeed' },
        { key: 'traffic_sign' },
        { key: 'width' },
        { key: 'length' },
        { key: 'description', hideIfEmpty: true },
        { key: 'composit_route_relations' },
        // Last: links to photos, not a property of the object.
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'atlas_bikelanesPresence',
    tileTables: ['bikelanesPresence'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'composit_road_bikelanes' }],
    },
  },
  {
    id: 'atlas_bikeSuitability',
    tileTables: ['bikeSuitability'],
    minzoom: 10,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'name' },
        { key: 'road' },
        { key: 'bikeSuitability' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'traffic_sign' },
      ],
    },
  },
  {
    id: 'atlas_publicTransport',
    tileTables: ['publicTransport'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'name' }, { key: 'category' }],
    },
  },
  {
    id: 'atlas_poiClassification',
    tileTables: ['poiClassification'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'name' }, { key: 'category' }, { key: 'type' }],
    },
  },
  {
    id: 'atlas_places',
    tileTables: ['places'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'name' }, { key: 'place' }, { key: 'population' }, { key: 'population_date' }],
    },
  },
  {
    id: 'atlas_barriers',
    tileTables: ['barrierAreas', 'barrierLines'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: { enabled: false },
  },
  {
    id: 'atlas_landuse',
    tileTables: ['landuse'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'landuse' }],
    },
  },
  {
    id: 'atlas_bicycleParking',
    tileTables: ['bicycleParking_points', 'bicycleParking_areas'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'kind' },
        { key: 'capacity' },
        { key: 'access' },
        { key: 'covered' },
        { key: 'name', hideIfEmpty: true },
        { key: 'operator', hideIfEmpty: true },
        { key: 'operator_type', hideIfEmpty: true },
        { key: 'network', hideIfEmpty: true },
        { key: 'stand_type', hideIfEmpty: true },
        { key: 'rental_type', hideIfEmpty: true },
        { key: 'position', hideIfEmpty: true },
        { key: 'in_mobility_hub', hideIfEmpty: true },
        { key: 'lit', hideIfEmpty: true },
        { key: 'description', hideIfEmpty: true },
        // Last: links to photos, not a property of the object.
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'atlas_trafficSigns',
    tileTables: ['trafficSigns'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [{ key: 'traffic_sign' }],
    },
  },
  {
    id: 'atlas_todos_lines',
    tileTables: ['todos_lines'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [],
    },
  },
]
