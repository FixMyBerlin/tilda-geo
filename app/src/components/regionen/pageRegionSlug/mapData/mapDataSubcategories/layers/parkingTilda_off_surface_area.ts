import { parkingSurfaces } from './parkingValues'
import type { StyleLayer } from './utils/types'

export const layers_parkingTilda_off_surface_area: StyleLayer[] = [
  {
    id: 'off_surface_bg',
    type: 'fill',
    paint: {
      'fill-color': [
        'case',
        ['match', ['get', 'surface'], parkingSurfaces.soft, true, false],
        'hsl(142, 94%, 40%)',
        ['match', ['get', 'surface'], parkingSurfaces.hard, true, false],
        'hsl(344, 93%, 35%)',
        ['match', ['get', 'surface'], parkingSurfaces.semi, true, false],
        'hsl(164, 92%, 42%)',
        ['has', 'surface'],
        'hsl(280, 94%, 63%)',
        'rgb(199, 199, 199)',
      ],
      'fill-opacity': 0.75,
    },
  },
  {
    id: 'off_surface_outline',
    type: 'line',
    paint: {
      'line-color': [
        'case',
        ['match', ['get', 'surface'], parkingSurfaces.soft, true, false],
        'hsl(142, 94%, 40%)',
        ['match', ['get', 'surface'], parkingSurfaces.hard, true, false],
        'hsl(344, 93%, 35%)',
        ['match', ['get', 'surface'], parkingSurfaces.semi, true, false],
        'hsl(164, 92%, 42%)',
        ['has', 'surface'],
        'hsl(280, 94%, 63%)',
        'rgb(199, 199, 199)',
      ],
      'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.67, 20, 5.33],
    },
  },
]
