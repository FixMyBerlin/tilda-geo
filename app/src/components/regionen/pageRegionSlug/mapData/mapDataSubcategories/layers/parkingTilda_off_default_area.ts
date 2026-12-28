import type { ExpressionSpecification } from 'maplibre-gl'
import { parkingConditions } from './parkingValues'
import type { StyleLayer } from './utils/types'

// The order matters for the Masterportal export (`scripts/MapLibreToMasterportal`): there the first
// matching value wins.
const conditionCategoryPrimaryFillColor = [
  'match',
  ['get', 'condition_category_primary'],
  parkingConditions.noStopping,
  '#EB0000',
  parkingConditions.busLane,
  '#EB0000',
  parkingConditions.noParking,
  '#F97316',
  parkingConditions.disabledPrivate,
  '#5B21B6',
  parkingConditions.disabled,
  '#8B5CF6',
  parkingConditions.loading,
  '#93D6FF',
  parkingConditions.charging,
  '#5EF20C',
  parkingConditions.taxi,
  '#FEE13A',
  parkingConditions.carSharing,
  '#6B7280',
  parkingConditions.private,
  '#FF7162',
  parkingConditions.accessRestriction,
  '#4B5563',
  parkingConditions.vehicleRestriction,
  '#6B7280',
  parkingConditions.mixed,
  '#2EB499',
  parkingConditions.residents,
  '#BE3C3C',
  parkingConditions.paid,
  '#0E7490',
  parkingConditions.timeLimited,
  '#60A5FA',
  parkingConditions.free,
  '#16A34A',
  '#4B5563',
] satisfies ExpressionSpecification

export const layers_parkingTilda_off_default_area: StyleLayer[] = [
  {
    id: 'off_type_bg',
    type: 'fill',
    paint: {
      'fill-color': conditionCategoryPrimaryFillColor,
      'fill-opacity': 0.33,
    },
  },
  {
    id: 'off_type_outline',
    type: 'line',
    paint: {
      'line-color': conditionCategoryPrimaryFillColor,
      'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.67, 20, 5.33],
    },
  },
]
