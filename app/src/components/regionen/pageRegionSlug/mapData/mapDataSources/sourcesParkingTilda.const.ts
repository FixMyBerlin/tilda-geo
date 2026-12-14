import { SIMPLIFY_MAX_ZOOM, SIMPLIFY_MIN_ZOOM } from '@/server/instrumentation/generalization.const'
import type { MapDataSource } from '../types'

export type SourcesParkingTildaId =
  | 'tilda_parkings'
  | 'tilda_parkings_cutouts'
  | 'tilda_parkings_no'
  | 'tilda_parkings_off_street'

export const sourcesParkingTilda: MapDataSource<SourcesParkingTildaId>[] = [
  {
    id: 'tilda_parkings',
    // NOTE: We have the lines, the labels and the areas (as "shadow" data) in one response
    tileTables: [
      'parkings',
      'parkings_edges',
      'parkings_edges_labels',
      'parkings_labels',
      'parkings_separate',
    ],
    minzoom: SIMPLIFY_MIN_ZOOM,
    // We need to apply a higher maxzoom here so the data from parkings_separate gets loaded that is only visible starting at 17
    // We could add the "separate" from 14 (our default) and only hide it visually.
    // But I assume that this approach has smaller data (and higher geometric accuracy).
    // maxzoom: SIMPLIFY_MAX_ZOOM,
    maxzoom: 17, // See processing/topics/parking/7_finalize_parkings.sql:89
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'parking' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'capacity' },
        { key: 'staggered', hideIfEmpty: true },
        { key: 'orientation' },
        { key: 'direction', hideIfEmpty: true },
        { key: 'composit_condition_category' },
        { key: 'reason', hideIfEmpty: true },
        { key: 'traffic_sign' },
        { key: 'zone', hideIfEmpty: true },
        { key: 'covered', hideIfEmpty: true },
        { key: 'location', hideIfEmpty: true },
        { key: 'markings', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'area' },
        // 'side',
        // Road
        { key: 'road' },
        { key: 'road_name' },
        { key: 'road_width', hideIfEmpty: true },
        { key: 'operator_type' },
        { key: 'road_oneway', hideIfEmpty: true },
        // OTHER
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'tilda_parkings_cutouts',
    tileTables: ['parkings_cutouts'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: 17, // higher than default to fix geometric precision for circles and such
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        //
        { key: 'category' },
        { key: 'buffer_radius', hideIfEmpty: true },
      ],
    },
  },
  {
    id: 'tilda_parkings_no',
    tileTables: ['parkings_no'],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: SIMPLIFY_MAX_ZOOM,
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        //
        { key: 'reason', hideIfEmpty: true },
        { key: 'parking' },
        { key: 'composit_mapillary' },
      ],
    },
  },
  {
    id: 'tilda_parkings_off_street',
    tileTables: [
      'off_street_parking_areas',
      'off_street_parking_area_labels',
      'off_street_parking_points',
    ],
    minzoom: SIMPLIFY_MIN_ZOOM,
    maxzoom: 17, // higher than default to fix geometric precision for circles and such
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
    promoteId: 'id',
    osmIdConfig: { osmTypeId: 'id' },
    directionArrows: false,
    inspector: {
      enabled: true,
      highlightingKey: 'id',
      rows: [
        { key: 'parking' },
        { key: 'informal', hideIfEmpty: true },
        { key: 'capacity' },
        { key: 'orientation', hideIfEmpty: true },
        { key: 'direction', hideIfEmpty: true },
        { key: 'composit_condition_category' },
        { key: 'traffic_sign' },
        { key: 'zone', hideIfEmpty: true },
        { key: 'covered', hideIfEmpty: true },
        { key: 'location', hideIfEmpty: true },
        { key: 'markings', hideIfEmpty: true },
        { key: 'reason', hideIfEmpty: true },
        { key: 'composit_surface_smoothness' },
        { key: 'area' },
        { key: 'operator_type' },
        { key: 'composit_mapillary' },
      ],
    },
  },
]
