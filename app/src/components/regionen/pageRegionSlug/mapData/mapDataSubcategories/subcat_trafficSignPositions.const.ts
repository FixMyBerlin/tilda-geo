import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import {
  type TrafficSignZoneClass,
  trafficSignZoneAssumedSource,
  trafficSignZonesSourceLayer,
} from '../trafficSigns/trafficSignZones'
import type { FileMapDataSubcategory, FileMapDataSubcategoryStyleLegend } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import type { StyleLayer } from './layers/utils/types'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'
import {
  trafficSignPositionLegends,
  trafficSignPositionsStyle,
  trafficSignsSource,
} from './trafficSignsSharedStyle.const'

const subcatId = 'trafficSignPositions'
export type SubcatTrafficSignPositionsId = typeof subcatId
export type SubcatTrafficSignPositionsStyleIds = 'default' | 'zones'

// Not shared with the parking legends: a parking colour names a parking condition, not a zone class.
const zoneClassColors = {
  speed: '#60A5FA',
  bicycle: '#16A34A',
  living: '#FEE13A',
  pedestrian: '#8B5CF6',
  parking: '#6B7280',
} satisfies Record<TrafficSignZoneClass, string>

const zoneGapColor = '#F97316'
// A street with a speed limit near a zone of that speed, without a zone tag.
const zoneCandidateColor = '#1D4ED8'
const zoneGapOutlineColor = '#C2410C'
const zoneClassColorExpression = [
  'match',
  ['get', 'zone_class'],
  'speed',
  zoneClassColors.speed,
  'bicycle',
  zoneClassColors.bicycle,
  'living',
  zoneClassColors.living,
  'pedestrian',
  zoneClassColors.pedestrian,
  zoneClassColors.parking,
] satisfies ExpressionSpecification

// Zones without a zone tag, assumed from a speed limit, are drawn weaker: half the fill opacity
// and a dashed outline. Zones without `zone_source` are tagged zones.
const zoneIsAssumed = [
  '==',
  ['get', 'zone_source'],
  trafficSignZoneAssumedSource,
] satisfies FilterSpecification
const zoneIsTagged = [
  '!=',
  ['get', 'zone_source'],
  trafficSignZoneAssumedSource,
] satisfies FilterSpecification

const zoneLayerBeforeId = 'atlas-app-beforeid-below-road'
// The areas lie below roads and buildings; the highlight of a selected area goes above them.
const zoneHighlightBeforeId = 'atlas-app-beforeid-below-roadname'

const zoneFillLayer = {
  id: 'zones-fill',
  type: 'fill',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['==', ['get', 'kind'], 'zone'],
  paint: {
    'fill-color': zoneClassColorExpression,
    'fill-opacity': ['case', zoneIsAssumed, 0.11, 0.22],
  },
} satisfies StyleLayer

const zoneOutlineLayer = {
  id: 'zones-outline',
  type: 'line',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['all', ['==', ['get', 'kind'], 'zone'], zoneIsTagged],
  layout: {
    'line-join': 'round',
  },
  paint: {
    'line-color': zoneClassColorExpression,
    'line-width': 1,
    'line-opacity': 0.8,
  },
} satisfies StyleLayer

// Same as `zones-outline`, with a dashed line. The dash is a layer of its own: `line-dasharray`
// takes literal arrays, so it cannot follow `zone_source` per feature in the style.
const zoneAssumedOutlineLayer = {
  id: 'zones-outline-assumed',
  type: 'line',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['all', ['==', ['get', 'kind'], 'zone'], zoneIsAssumed],
  layout: {
    'line-join': 'round',
  },
  paint: {
    'line-color': zoneClassColorExpression,
    'line-width': 1,
    'line-opacity': 0.8,
    'line-dasharray': [2, 2],
  },
} satisfies StyleLayer

const zoneGapFillLayer = {
  id: 'zones-gaps-fill',
  type: 'fill',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['==', ['get', 'kind'], 'gap'],
  paint: {
    'fill-color': zoneGapColor,
    'fill-opacity': 0.45,
  },
} satisfies StyleLayer

const zoneGapOutlineLayer = {
  id: 'zones-gaps-outline',
  type: 'line',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['==', ['get', 'kind'], 'gap'],
  layout: {
    'line-join': 'round',
  },
  paint: {
    'line-color': zoneGapOutlineColor,
    'line-width': 2.5,
  },
} satisfies StyleLayer

const zoneCandidateFillLayer = {
  id: 'zones-candidates-fill',
  type: 'fill',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['==', ['get', 'kind'], 'candidate'],
  paint: {
    'fill-color': zoneCandidateColor,
    'fill-opacity': 0.15,
  },
} satisfies StyleLayer

const zoneCandidateOutlineLayer = {
  id: 'zones-candidates-outline',
  type: 'line',
  minzoom: 9,
  beforeId: zoneLayerBeforeId,
  highlightBeforeId: zoneHighlightBeforeId,
  filter: ['==', ['get', 'kind'], 'candidate'],
  layout: {
    'line-join': 'round',
  },
  paint: {
    'line-color': zoneCandidateColor,
    'line-width': 1.5,
    'line-dasharray': [1, 1],
  },
} satisfies StyleLayer

// The legend swatch is a lighter tint of the speed colour, as the assumed fill is paler on the map.
const zoneAssumedLegendColor = '#BFDBFE'

const zoneLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'zone-speed',
    name: 'Tempo-Zone (Tempo 10, 20, 30)',
    style: { type: 'fill', color: zoneClassColors.speed },
  },
  {
    id: 'zone-speed-assumed',
    name: 'Tempo-Zone, vermutet (Tempolimit ohne Zonen-Tag)',
    desc: [
      'Blasser und gestrichelt umrandet: Die Zone ergibt sich aus dem Tempolimit der Straßen, ein Zonen-Tag fehlt.',
    ],
    style: { type: 'fill', color: zoneAssumedLegendColor },
  },
  {
    id: 'zone-bicycle',
    name: 'Fahrradzone',
    style: { type: 'fill', color: zoneClassColors.bicycle },
  },
  {
    id: 'zone-living',
    name: 'Verkehrsberuhigter Bereich',
    style: { type: 'fill', color: zoneClassColors.living },
  },
  {
    id: 'zone-pedestrian',
    name: 'Fußgängerzone',
    style: { type: 'fill', color: zoneClassColors.pedestrian },
  },
  {
    id: 'zone-parking',
    name: 'Parkzone',
    style: { type: 'fill', color: zoneClassColors.parking },
  },
  {
    id: 'zone-gap',
    name: 'Lücke: Straße ohne Zonen-Tag',
    desc: ['Straße innerhalb einer Zone, der der Zonen-Tag fehlt.'],
    style: { type: 'fill', color: zoneGapColor },
  },
  {
    id: 'zone-candidate',
    name: 'Kandidat: Tempolimit nah an einer Zone',
    desc: [
      'Straßen mit Tempolimit ohne Zonen-Tag, die allein keine Zone bilden, aber nah an einer Zone gleichen Tempos liegen.',
    ],
    style: { type: 'fill', color: zoneCandidateColor },
  },
]

export const subcat_trafficSignPositions: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Schilder',
  ui: 'dropdown',
  sourceId: trafficSignsSource,
  styles: [
    defaultStyleHidden,
    trafficSignPositionsStyle,
    {
      id: 'zones',
      name: 'Schilder und Zonen',
      layers: [
        ...wrapSourceLayers({
          layers: [
            zoneFillLayer,
            zoneOutlineLayer,
            zoneAssumedOutlineLayer,
            zoneGapFillLayer,
            zoneGapOutlineLayer,
            zoneCandidateFillLayer,
            zoneCandidateOutlineLayer,
          ],
          source: trafficSignsSource,
          sourceLayer: trafficSignZonesSourceLayer,
        }),
        ...trafficSignPositionsStyle.layers,
      ],
      legends: [...trafficSignPositionLegends, ...zoneLegends],
    },
  ],
}
