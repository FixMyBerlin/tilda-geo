import type { FileMapDataSubcategory } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { layers_parkingTilda_off_default_area } from './layers/parkingTilda_off_default_area'
import { layers_parkingTilda_off_default_points } from './layers/parkingTilda_off_default_points'
import { layers_parkingTilda_off_kind_area } from './layers/parkingTilda_off_kind_area'
import { layers_parkingTilda_off_labels } from './layers/parkingTilda_off_labels'
import { layers_parkingTilda_off_surface_area } from './layers/parkingTilda_off_surface_area'
import type { WrapSourceLayersProps } from './layers/utils/wrapSourceLayers'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'
import {
  parkingTildaOffStreetDefaultLegends,
  parkingTildaOffStreetKindLegends,
  parkingTildaOffStreetSurfaceLegends,
} from './parkingTildaSharedLegends.const'

const subcatId = 'parkingTildaOffStreet'
const source = 'tilda_parkings_off_street'
const sourceLayer = 'off_street_parking_areas'
const sourceLayerLabel = 'off_street_parking_area_labels'
const sourceLayerPoint = 'off_street_parking_points'
// The first zoom level with data, see `area_minzoom.lua`.
const minzoomPoint = 14
export type SubcatParkingTildaOffStreetId = typeof subcatId
export type SubcatParkingTildaOffStreetStyleIds =
  | 'default'
  | 'surface'
  | 'kind'
  // Legacy values for old url configs:
  | 'conditional'

const publicFilter: WrapSourceLayersProps['additionalFilter'] = [
  'match',
  ['get', 'operator_type'],
  ['public'],
  true,
  false,
]

const createOffStreetStyleLayers = (filter: WrapSourceLayersProps['additionalFilter']) =>
  [
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_default_area,
      additionalFilter: filter,
      source,
      sourceLayer,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_default_points,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerPoint,
      minzoom: minzoomPoint,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_labels,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerLabel,
      interactive: false,
    }),
  ] satisfies FileMapDataSubcategory['styles'][number]['layers']

const createOffStreetSurfaceStyleLayers = (filter: WrapSourceLayersProps['additionalFilter']) =>
  [
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_surface_area,
      additionalFilter: filter,
      source,
      sourceLayer,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_default_points,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerPoint,
      minzoom: minzoomPoint,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_labels,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerLabel,
      interactive: false,
    }),
  ] satisfies FileMapDataSubcategory['styles'][number]['layers']

const createOffStreetKindStyleLayers = (filter: WrapSourceLayersProps['additionalFilter']) =>
  [
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_kind_area,
      additionalFilter: filter,
      source,
      sourceLayer,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_default_points,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerPoint,
      minzoom: minzoomPoint,
    }),
    ...wrapSourceLayers({
      layers: layers_parkingTilda_off_labels,
      additionalFilter: filter,
      source,
      sourceLayer: sourceLayerLabel,
      interactive: false,
    }),
  ] satisfies FileMapDataSubcategory['styles'][number]['layers']

export const createSharedOffStreetStyles = (filter: WrapSourceLayersProps['additionalFilter']) =>
  [
    defaultStyleHidden,
    {
      id: 'default',
      name: 'Parkbeschränkungen',
      layers: createOffStreetStyleLayers(filter),
      legends: parkingTildaOffStreetDefaultLegends,
    },
    {
      id: 'surface',
      name: 'Oberfläche',
      layers: createOffStreetSurfaceStyleLayers(filter),
      legends: parkingTildaOffStreetSurfaceLegends,
    },
    {
      id: 'kind',
      name: 'Typ',
      layers: createOffStreetKindStyleLayers(filter),
      legends: parkingTildaOffStreetKindLegends,
    },
  ] satisfies FileMapDataSubcategory['styles']

export const subcat_parkingTilda_offStreet_public: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Öffentliches Parken abseits des Straßenraums',
  // desc: 'Parken auf öffentlich gewidmeten Flächen abseits des Straßenraums',
  ui: 'dropdown',
  sourceId: source,
  beforeId: undefined,
  styles: createSharedOffStreetStyles(publicFilter),
}
