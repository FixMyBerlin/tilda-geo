import type { TableId } from '../mapDataSources/tables.const'
import type { FileMapDataSubcategory, FileMapDataSubcategoryStyleLegend } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { layers_roads_smooth_all } from './layers/roads_smooth_all'
import { layers_roads_smooth_bad } from './layers/roads_smooth_bad'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

const subcatId = 'surfaceRoads'
const source = 'atlas_roads'
const sourceLayer = 'roads'
export type SubcatSurfaceRoadsId = typeof subcatId
export type SubcatSurfaceRoadsStyleIds = 'default' | 'bad'

export const legendSurfaceDefault = (table: TableId): FileMapDataSubcategoryStyleLegend[] => [
  {
    id: 'very_bad',
    name: 'Sehr schlecht',
    filter: { table, key: 'smoothness', condition: ['very_bad'] },
    style: { type: 'line', color: '#d8035c' },
  },
  {
    id: 'bad',
    name: 'Schlecht',
    filter: { table, key: 'smoothness', condition: ['bad'] },
    style: { type: 'line', color: '#f90606' },
  },
  {
    id: 'intermediate',
    name: 'Mittel',
    filter: { table, key: 'smoothness', condition: ['intermediate'] },
    style: { type: 'line', color: '#faa00f' },
  },
  {
    id: 'good',
    name: 'Gut',
    filter: { table, key: 'smoothness', condition: ['good'] },
    style: { type: 'line', color: '#b5ea2e' },
  },
  {
    id: 'excellent',
    name: 'Sehr gut',
    filter: { table, key: 'smoothness', condition: ['excellent'] },
    style: { type: 'line', color: '#37f644' },
  },
]

export const legendSurfaceBad = (table: TableId): FileMapDataSubcategoryStyleLegend[] => [
  {
    id: 'very_bad',
    name: 'Sehr schlecht',
    filter: { table, key: 'smoothness', condition: ['very_bad'] },
    style: { type: 'line', color: '#d8035c', dasharray: [3, 2] },
  },
  {
    id: 'bad',
    name: 'Schlecht',
    filter: { table, key: 'smoothness', condition: ['bad'] },
    style: { type: 'line', color: '#f90606', dasharray: [3, 2] },
  },
]

export const subcat_surface_roads: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Straßen',
  ui: 'dropdown',
  sourceId: source,
  styles: [
    defaultStyleHidden,
    {
      id: 'default',
      name: 'Standard',
      layers: wrapSourceLayers({
        layers: layers_roads_smooth_all,
        source,
        sourceLayer,
      }),
      legends: legendSurfaceDefault(sourceLayer),
    },
    {
      id: 'bad',
      name: 'Nur schlechte Oberflächen',
      layers: wrapSourceLayers({
        layers: layers_roads_smooth_bad,
        source,
        sourceLayer,
      }),
      legends: legendSurfaceBad(sourceLayer),
    },
  ],
}
