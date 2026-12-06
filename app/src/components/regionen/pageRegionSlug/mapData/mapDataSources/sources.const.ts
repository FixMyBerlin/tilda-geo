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
      documentedKeys: ['name', 'admin_level'],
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
      documentedKeys: [
        'name',
        'composit_parent_highway',
        'category',
        'informal__if_present',
        'operator_type__if_present',
        'oneway',
        'traffic_sign',
        'width',
        'bridge__if_present',
        'covered__if_present',
        'separation_left__if_present',
        'buffer_left__if_present',
        'marking_left__if_present',
        'traffic_mode_left__if_present',
        'separation_right__if_present',
        'buffer_right__if_present',
        'marking_right__if_present',
        'traffic_mode_right__if_present',
        'composit_surface_smoothness',
        'surface_color__if_present',
        'description__if_present',
        'length',
        'composit_route_relations',
        // Last: links to photos, not a property of the object.
        'composit_mapillary',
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
      documentedKeys: [
        'name',
        'ref',
        'cycle_highway__if_present',
        'operator',
        'network',
        'network_type__if_present',
        'roundtrip__if_present',
        'cycle_network_key__if_present',
        'distance__if_present',
        'symbol_description__if_present',
        'colours__if_present',
        // 'osmc:symbol__if_present', // We need a decoder https://hiking.waymarkedtrails.org/osmc_symbols.html, https://wiki.openstreetmap.org/wiki/DE:Key:osmc:symbol#G%C3%BCltige_Werte_f%C3%BCr_die_jeweiligen_Komponenten
        'wikipedia__if_present',
        'website__if_present',
        'route_description__if_present',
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
      documentedKeys: [
        // Same as 'roadsPathClasses'
        'name',
        'road',
        'informal__if_present',
        'oneway',
        'oneway_bicycle__if_present',
        'composit_surface_smoothness',
        'surface_color__if_present',
        'lit__if_present',
        'composit_maxspeed',
        'traffic_sign',
        'width',
        'length',
        'description__if_present',
        'composit_route_relations',
        // Last: links to photos, not a property of the object.
        'composit_mapillary',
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
      documentedKeys: [
        'name',
        'road',
        'informal__if_present',
        'oneway__if_present',
        'oneway_bicycle__if_present',
        'lit__if_present',
        'composit_surface_smoothness',
        'traffic_sign',
        'width__if_present',
        'bridge__if_present',
        'tunnel__if_present',
        'area',
        'description__if_present',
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
      documentedKeys: [
        // Same as 'roads'
        'name',
        'road',
        'informal__if_present',
        'oneway',
        'oneway_bicycle__if_present',
        'composit_surface_smoothness',
        'surface_color__if_present',
        'lit__if_present',
        'composit_maxspeed',
        'traffic_sign',
        'width',
        'length',
        'description__if_present',
        'composit_route_relations',
        // Last: links to photos, not a property of the object.
        'composit_mapillary',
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
      documentedKeys: ['composit_road_bikelanes'],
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
      documentedKeys: [
        'name',
        'road',
        'bikeSuitability',
        'informal__if_present',
        'composit_surface_smoothness',
        'traffic_sign',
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
      documentedKeys: ['name', 'category'],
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
      documentedKeys: ['name', 'category', 'type'],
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
      documentedKeys: ['name', 'place', 'population', 'population_date'],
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
      documentedKeys: ['landuse'],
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
      documentedKeys: [
        'kind',
        'capacity',
        'access',
        'covered',
        'name__if_present',
        'operator__if_present',
        'operator_type__if_present',
        'network__if_present',
        'stand_type__if_present',
        'rental_type__if_present',
        'position__if_present',
        'in_mobility_hub__if_present',
        'lit__if_present',
        'description__if_present',
        // Last: links to photos, not a property of the object.
        'composit_mapillary',
      ],
    },
  },
  {
    id: 'atlas_trafficSigns',
    tileTables: ['trafficSigns', 'trafficSignZones'],
    // Points and areas: the zone outlines have no direction.
    directionArrows: false,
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
      documentedKeys: [
        'traffic_sign',
        'sign_source',
        'road_ids__if_present',
        'grouped_ids__if_present',
      ],
      relatedTildaFeatures: [
        {
          key: 'road_ids',
          description:
            'Die Straße, für die das Schild gilt. Ein Schild auf der Straße gehört zu ihr. Ein Schild daneben gehört zu der Straße im Umkreis von 20 m, deren Tags das Schild nennen (laut Verkehrszeichen-Katalog), sonst zu der, die zu seiner Ausrichtung passt, sonst zur nächsten.',
        },
        {
          key: 'grouped_ids',
          description:
            'Dieses Schild ist in OpenStreetMap zweimal erfasst: als Schildknoten auf der Straße und als Mast daneben. Die Karte zeigt es nur am Mast; die Liste nennt die Schildknoten auf der Straße.',
        },
      ],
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
      documentedKeys: [],
    },
  },
]
