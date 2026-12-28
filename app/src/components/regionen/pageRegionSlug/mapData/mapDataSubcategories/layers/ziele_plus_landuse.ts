import type { StyleLayer } from './utils/types'

/** The `landuse` values per color; the legend entries filter by the same lists. */
export const landuseTypes = {
  residential: ['residential'],
  nonResidential: [
    'allotments',
    'brownfield',
    'cemetery',
    'civic',
    'civic_admin',
    'commercial',
    'construction',
    'education',
    'farmyard',
    'garages',
    'industrial',
    'religious',
    'retail',
    'school',
    'university',
    'kindergarten',
    'college',
    'hospital',
    'clinic',
    'prison',
    'park',
    'garden',
    'dog_park',
    'sports_centre',
    'stadium',
  ],
}

export const layers_ziele_plus_landuse: StyleLayer[] = [
  {
    id: 'tarmac-landuse-test-datensatz-0r36t3',
    type: 'fill',
    filter: ['has', 'landuse'],
    paint: {
      'fill-color': [
        'case',
        ['match', ['get', 'landuse'], landuseTypes.residential, true, false],
        '#fdd4c4',
        ['match', ['get', 'landuse'], landuseTypes.nonResidential, true, false],
        '#cec0fb',
        'rgba(255, 255, 255, 0.57)',
      ],
    },
  },
]
