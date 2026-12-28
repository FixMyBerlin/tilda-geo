import { roadTypes } from './roadTypes'
import type { StyleLayer } from './utils/types'

/** The `road` values per color; the legend entries filter by the same lists. */
export const classifiedRoadTypes = {
  primary: ['primary', 'primary_link'],
  secondary: ['secondary', 'secondary_link'],
  tertiary: ['tertiary', 'tertiary_link'],
}

export const layers_roads_mainstreets_classified: StyleLayer[] = [
  {
    id: 'roadclassification_primary',
    type: 'line',
    filter: ['match', ['get', 'road'], roadTypes.main, true, false],
    minzoom: 7.7,
    paint: {
      'line-color': [
        'match',
        ['get', 'road'],
        classifiedRoadTypes.tertiary,
        '#cab007',
        classifiedRoadTypes.secondary,
        '#07b072',
        classifiedRoadTypes.primary,
        '#1992f5',
        'red',
      ],
      'line-opacity': 0.4,
      'line-width': ['interpolate', ['linear'], ['zoom'], 6, 2, 12, 8],
    },
  },
  {
    id: 'roadclassification_motortrunk copy 2',
    type: 'line',
    filter: ['match', ['get', 'road'], roadTypes.motor, true, false],
    minzoom: 7.7,
    paint: {
      'line-color': '#828282',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 14, 1.5, 16, 2],
    },
  },
  {
    id: 'hitarea-roadclassification copy 2',
    type: 'line',
    filter: ['match', ['get', 'road'], [...roadTypes.main, ...roadTypes.motor], true, false],
    layout: {
      'line-cap': 'round',
    },
    paint: {
      'line-color': 'rgb(216, 20, 255)',
      'line-opacity': 0,
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14.1, 10, 22, 12],
    },
  },
]
