import type { StyleLayer } from './utils/types'

/** The `category` values per layer; the legend entries filter by the same lists. */
export const bikelanesDefaultCategories = {
  separated: [
    'footAndCyclewaySegregated_adjoining',
    'footAndCyclewaySegregated_adjoiningOrIsolated',
    'cycleway_isolated',
    'cycleway_adjoining',
    'bicycleRoad',
    'footAndCyclewaySegregated_isolated',
    'cycleway_adjoiningOrIsolated',
    'cyclewayOnHighwayProtected',
  ],
  lane: [
    'cyclewayOnHighway_exclusive',
    'cyclewayOnHighwayBetweenLanes',
    'cyclewayLink',
    'crossing',
    'cyclewayOnHighway_advisory',
    'cyclewayOnHighway_advisoryOrExclusive',
  ],
  foot: [
    'footAndCyclewayShared_isolated',
    'footAndCyclewayShared_adjoining',
    'footAndCyclewayShared_adjoiningOrIsolated',
  ],
  sidewalk: [
    'footwayBicycleYes_isolated',
    'pedestrianAreaBicycleYes',
    'footwayBicycleYes_adjoining',
    'footwayBicycleYes_adjoiningOrIsolated',
  ],
  mixed: [
    'sharedMotorVehicleLane',
    'bicycleRoad_vehicleDestination',
    'sharedBusLaneBusWithBike',
    'sharedBusLaneBikeWithBus',
  ],
  needsClarification: ['needsClarification'],
}

export const layers_bikelanes_default: StyleLayer[] = [
  {
    id: 'needsClarification',
    type: 'line',
    filter: [
      'match',
      ['get', 'category'],
      bikelanesDefaultCategories.needsClarification,
      true,
      false,
    ],
    paint: {
      'line-color': '#a97bea',
      'line-dasharray': [2.5, 0.5],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'Gehweg Rad frei',
    type: 'line',
    filter: ['match', ['get', 'category'], bikelanesDefaultCategories.sidewalk, true, false],
    paint: {
      'line-color': '#9fb9f9',
      'line-dasharray': [2, 2],
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0, 15, -1],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'Fuehrung mit Kfz-explizit',
    type: 'line',
    filter: ['match', ['get', 'category'], bikelanesDefaultCategories.mixed, true, false],
    paint: {
      'line-color': '#0098f0',
      'line-dasharray': [3, 1],
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0, 15, -1],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'Fuehrung mit Fussverkehr',
    type: 'line',
    filter: ['match', ['get', 'category'], bikelanesDefaultCategories.foot, true, false],
    paint: {
      'line-color': '#174ed9',
      'line-dasharray': [3, 1],
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0, 15, -1],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'Fuehrung eigenstaendig auf Fahrbahn',
    type: 'line',
    filter: ['match', ['get', 'category'], bikelanesDefaultCategories.lane, true, false],
    paint: {
      'line-color': '#0098f0',
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0, 15, -1],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'fuehrung baul. abgesetzt von Kfz',
    type: 'line',
    filter: ['match', ['get', 'category'], bikelanesDefaultCategories.separated, true, false],
    paint: {
      'line-color': '#174ed9',
      'line-offset': ['interpolate', ['linear'], ['zoom'], 12, 0, 15, -1],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.5, 10, 1.5, 14, 2, 16, 3],
    },
  },
  {
    id: 'hitarea-bikelanes',
    type: 'line',
    filter: ['has', 'category'],
    layout: {
      'line-cap': 'round',
    },
    paint: {
      'line-color': 'hsl(290, 100%, 54%)',
      'line-opacity': 0,
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14.1, 10, 22, 12],
    },
  },
]
