import type { FileMapDataSubcategory, FileMapDataSubcategoryStyle } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { bikelanesDefaultCategories, layers_bikelanes_default } from './layers/bikelanes_default'
import { bikelanesDetailsCategories, layers_bikelanes_details } from './layers/bikelanes_details'
import { layers_bikelanes_widths } from './layers/bikelanes_widths'
import { withBikelaneVisualLineOffset } from './layers/utils/bikelaneLineOffset'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'
import { wayIconLayers } from './layers/wayIconLayers'
import { bikelanesWidthLegend } from './subcat_radinfra_width.const'

const subcatId = 'bikelanes'
const source = 'atlas_bikelanes'
const sourceLayer = 'bikelanes'
export type SubcatBikelanesId = typeof subcatId
export type SubcatBikelanesStyleIds =
  | 'default'
  | 'details'
  | 'width'
  | 'completeness'
  | 'freshness'
  | 'bikelane_oneway_arrows'

const wayIcons = wayIconLayers({
  source,
  sourceLayer,
  transformLayers: withBikelaneVisualLineOffset,
})

export const bikelanesDefaultStyle: FileMapDataSubcategoryStyle = {
  id: 'default',
  name: 'Führungsform einfach',
  layers: [
    ...wrapSourceLayers({
      layers: withBikelaneVisualLineOffset(layers_bikelanes_default),
      source,
      sourceLayer,
    }),
    ...wayIcons,
  ],
  legends: [
    {
      id: 'separated',
      name: 'Führung baul. abgesetzt von Kfz',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDefaultCategories.separated,
      },
      style: {
        type: 'line',
        color: '#174ed9',
      },
    },
    {
      id: 'lane',
      name: 'Führung eigenständig auf Fahrbahn',
      filter: { table: 'bikelanes', key: 'category', condition: bikelanesDefaultCategories.lane },
      style: {
        type: 'line',
        color: '#0098f0',
      },
    },
    {
      id: 'foot',
      name: 'Führung mit Fußverkehr',
      filter: { table: 'bikelanes', key: 'category', condition: bikelanesDefaultCategories.foot },
      style: {
        type: 'line',
        color: '#174ed9',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'sidewalk',
      name: 'Fußverkehr mit Rad frei',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDefaultCategories.sidewalk,
      },
      style: {
        type: 'line',
        color: '#9fb9f9',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'mixed',
      name: 'Führung mit Kfz (explizit)',
      filter: { table: 'bikelanes', key: 'category', condition: bikelanesDefaultCategories.mixed },
      desc: [
        'Anteilig genutzten Fahrstreifen',
        'Fahrradstraße mit Anlieger/Kfz frei',
        'Bussonderfahrstreifen mit Fahrrad frei',
        'Radfahrstreifen mit Freigabe Busverkehr',
      ],
      style: {
        type: 'line',
        color: '#0098f0',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'needsClarification',
      name: 'Führungsform unklar',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDefaultCategories.needsClarification,
      },
      style: {
        type: 'line',
        color: '#a97bea',
        dasharray: [2.5, 1],
      },
    },
  ],
}

export const bikelanesDetailsStyle: FileMapDataSubcategoryStyle = {
  id: 'details',
  name: 'Führungsform details',
  layers: [
    ...wrapSourceLayers({
      layers: withBikelaneVisualLineOffset(layers_bikelanes_details),
      source,
      sourceLayer,
    }),
    ...wayIcons,
  ],
  legends: [
    {
      id: 'footAndCyclewaySegregated',
      name: 'Getrennter Rad- und Gehweg ',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.footAndCyclewaySegregated,
      },
      style: {
        type: 'line',
        color: '#818cf8',
      },
    },
    {
      id: 'cycleway',
      name: 'Getrennter Radweg',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.cycleway,
      },
      style: {
        type: 'line',
        color: '#174ed9',
      },
    },
    {
      id: 'cyclewayOnHighwayProtected',
      name: 'Geschuetzter Radfahrstreifen',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.cyclewayOnHighwayProtected,
      },
      style: {
        type: 'line',
        color: '#7a0ff5',
      },
    },
    {
      id: 'cyclewayOnHighway_exclusive',
      name: 'Radfahrstreifen',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.cyclewayOnHighway_exclusive,
      },
      style: {
        type: 'line',
        color: '#2dd4bf',
      },
    },
    {
      id: 'cyclewayOnHighway',
      name: 'Schutzstreifen',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.cyclewayOnHighway,
      },
      style: {
        type: 'line',
        color: '#2dd4bf',
        dasharray: [1, 2.5],
      },
    },
    {
      id: 'crossing',
      name: 'Markierung Kreuzungsbereich',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.crossing,
      },
      style: {
        type: 'line',
        color: '#748b82',
      },
    },
    {
      id: 'footAndCyclewayShared',
      name: 'Gemeinsamer Geh- & Radweg',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.footAndCyclewayShared,
      },
      style: {
        type: 'line',
        color: '#e949ac',
      },
    },
    {
      id: 'footwayBicycleYes',
      name: 'Gehweg mit Rad frei',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.footwayBicycleYes,
      },
      style: {
        type: 'line',
        color: '#f08ed5',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'bicycleRoad',
      name: 'Fahrradstraße (keine Kfz)',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.bicycleRoad,
      },
      style: {
        type: 'line',
        color: '#fb923c',
      },
    },
    {
      id: 'bicycleRoad_vehicleDestination',
      name: 'Fahrradstraße (Mischverkehr)',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.bicycleRoad_vehicleDestination,
      },
      style: {
        type: 'line',
        color: '#fb923c',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'sharedBusLane',
      name: 'Gem. Fahrstreifen mit Bus',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.sharedBusLane,
      },
      desc: ['Bussonderfahrstreifen mit Fahrrad frei', 'Radfahrstreifen mit Freigabe Busverkehr'],
      style: {
        type: 'line',
        color: '#059669',
      },
    },
    {
      id: 'sharedMotorVehicleLane',
      name: 'Gem. Fahrstreifen mit Kfz (Markiert)',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.sharedMotorVehicleLane,
      },
      style: {
        type: 'line',
        color: '#059669',
        dasharray: [2.5, 1],
      },
    },
    {
      id: 'needsClarification',
      name: 'Führungsform unklar',
      filter: {
        table: 'bikelanes',
        key: 'category',
        condition: bikelanesDetailsCategories.needsClarification,
      },
      style: {
        type: 'line',
        color: '#b50382',
        dasharray: [2.5, 1],
      },
    },
  ],
}

const bikelanesWidthStyle: FileMapDataSubcategoryStyle = {
  id: 'width',
  name: 'Breite RVA',
  layers: [
    ...wrapSourceLayers({
      layers: withBikelaneVisualLineOffset(layers_bikelanes_widths),
      source,
      sourceLayer,
    }),
    ...wayIcons,
  ],
  legends: bikelanesWidthLegend,
}

export const subcat_bikelanes: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Radinfrastruktur',
  ui: 'dropdown',
  sourceId: source,
  beforeId: 'atlas-app-beforeid-top',
  styles: [defaultStyleHidden, bikelanesDefaultStyle, bikelanesDetailsStyle, bikelanesWidthStyle],
}
