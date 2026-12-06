import { trafficSignCardImagePrefix } from '../trafficSigns/trafficSignCardImageId'
import type { FileMapDataSubcategoryStyle, FileMapDataSubcategoryStyleLegend } from '../types'
import type { StyleLayer } from './layers/utils/types'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

export const trafficSignsSource = 'atlas_trafficSigns'
const trafficSignsSourceLayer = 'trafficSigns'

const signDotLayer = {
  id: 'signs-dots',
  type: 'circle',
  minzoom: 13,
  maxzoom: 15,
  filter: ['has', 'columns'],
  layout: {},
  paint: {
    'circle-color': '#374151',
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 2, 15, 4],
    'circle-stroke-color': '#ffffff',
    'circle-stroke-width': 1,
  },
} satisfies StyleLayer

// The card image id is `traffic-sign-card|` + the `columns` JSON of the feature.
const signCardLayer = {
  id: 'signs-cards',
  type: 'symbol',
  minzoom: 15,
  filter: ['has', 'columns'],
  layout: {
    'icon-image': ['concat', trafficSignCardImagePrefix, ['get', 'columns']],
    'icon-anchor': 'bottom',
    'icon-allow-overlap': true,
    'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.07, 17, 0.33, 19, 0.5],
  },
  paint: {},
} satisfies StyleLayer

export const trafficSignPositionLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'cards',
    name: 'Verkehrszeichen, je Fahrtrichtung eine Spalte',
    style: {
      type: 'signCard',
      color: 'rgb(210, 10, 10)',
    },
  },
  {
    id: 'dots',
    name: 'Position der Verkehrszeichen',
    desc: ['Ab Zoomstufe 15 werden die Schilder angezeigt.'],
    style: {
      type: 'circle',
      color: '#374151',
    },
  },
]

/** Style `default` of both sign subcategories: the sign dots and cards. */
export const trafficSignPositionsStyle = {
  id: 'default',
  name: 'Schilder',
  layers: wrapSourceLayers({
    layers: [signDotLayer, signCardLayer],
    source: trafficSignsSource,
    sourceLayer: trafficSignsSourceLayer,
  }),
  legends: trafficSignPositionLegends,
} satisfies FileMapDataSubcategoryStyle
