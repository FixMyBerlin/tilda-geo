import type { FileMapDataSubcategory } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { layers_pois_default } from './layers/pois_default'
import { formalEducationTypes, layers_pois_education } from './layers/pois_education'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

const subcatId = 'poi'
const source = 'atlas_poiClassification'
const sourceLayer = 'poiClassification'
export type SubcatPoiId = typeof subcatId
export type SubcatPoiStyleIds = 'default' | 'education'

export const subcat_poi: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Quellen & Ziele',
  ui: 'dropdown',
  sourceId: source,
  styles: [
    defaultStyleHidden,
    // TODO "Details" see https://www.figma.com/file/N9LROlksQn4tGHZp0k0KeS/OSM-Atlas?type=design&node-id=1005-8419&mode=design&t=sIuuLD4vxJJzKOWr-0
    // TODO "Nur S/W"
    {
      id: 'default',
      name: 'Einfach',
      layers: wrapSourceLayers({
        layers: layers_pois_default,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'bildung',
          name: 'Bildung',
          filter: { table: sourceLayer, key: 'category', condition: ['Bildung'] },
          style: { type: 'circle', color: '#3568de' },
        },
        {
          id: 'einkauf',
          name: 'Einkauf',
          filter: { table: sourceLayer, key: 'category', condition: ['Einkauf'] },
          style: { type: 'circle', color: '#80e5d1' },
        },
        {
          id: 'freizeit',
          name: 'Freizeit',
          filter: { table: sourceLayer, key: 'category', condition: ['Freizeit'] },
          style: { type: 'circle', color: '#b1e755' },
        },
        {
          id: 'besorgungen',
          name: 'Grundversorgung',
          filter: { table: sourceLayer, key: 'category', condition: ['Grundversorgung'] },
          style: { type: 'circle', color: '#f18241' },
        },
        {
          id: 'heatmap',
          name: 'Heatmap',
          style: {
            type: 'heatmap',
            color: '#952a09',
          },
        },
      ],
    },
    {
      id: 'education',
      name: 'Bildung und Kitas',
      layers: wrapSourceLayers({
        layers: layers_pois_education,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'children',
          name: 'Kindergarten',
          filter: {
            table: sourceLayer,
            key: 'formalEducation',
            condition: formalEducationTypes.children,
          },
          style: {
            type: 'circle',
            color: '#19a1b3',
          },
        },
        {
          id: 'school',
          name: 'Schule',
          filter: {
            table: sourceLayer,
            key: 'formalEducation',
            condition: formalEducationTypes.school,
          },
          style: {
            type: 'circle',
            color: '#1269e2',
          },
        },
        {
          id: 'uni',
          name: 'Hochschulen & Forschung',
          filter: {
            table: sourceLayer,
            key: 'formalEducation',
            condition: formalEducationTypes.university,
          },
          style: {
            type: 'circle',
            color: '#b070ff',
          },
        },
        {
          id: 'heatmap',
          name: 'Heatmap',
          style: {
            type: 'heatmap',
            color: '#1269e2',
          },
        },
      ],
    },
  ],
}
