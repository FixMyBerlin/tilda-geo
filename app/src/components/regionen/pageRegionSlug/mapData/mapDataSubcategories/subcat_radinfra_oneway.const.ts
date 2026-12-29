import type { FileMapDataSubcategory, FileMapDataSubcategoryStyleLegend } from '../types'
import { layers_radinfra_oneway } from './layers/radinfra_oneway'
import { withBikelaneVisualLineOffset } from './layers/utils/bikelaneLineOffset'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

const subcatId = 'bikelanes'
const source = 'atlas_bikelanes'
const sourceLayer = 'bikelanes'

const bikelanesOnewayLegend: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'yes',
    name: 'eine Richtung',
    filter: { table: 'bikelanes', key: 'oneway', condition: ['yes'] },
    style: {
      type: 'line',
      color: '#a1e217',
    },
  },
  {
    id: 'no',
    name: 'beide Richtungen',
    filter: { table: 'bikelanes', key: 'oneway', condition: ['no'] },
    style: {
      type: 'line',
      color: '#00c29e',
    },
  },
  {
    id: 'no_bike',
    name: 'beide Richtungen für Fahrrad',
    filter: { table: 'bikelanes', key: 'oneway', condition: ['car_not_bike'] },
    style: {
      type: 'line',
      color: '#00c29e',
      dasharray: [3, 2],
    },
  },
  {
    id: 'assumed_no',
    name: 'Zu prüfen: beide Richtungen?',
    filter: { table: 'bikelanes', key: 'oneway', condition: ['assumed_no'] },
    style: {
      type: 'line',
      color: '#fda5e4',
      dasharray: [3, 2],
      width: 2,
    },
  },
  {
    id: 'implicit_yes',
    name: 'Eine Richtung (abgeleitet)',
    filter: { table: 'bikelanes', key: 'oneway', condition: ['implicit_yes'] },
    style: {
      type: 'line',
      color: '#d8a5fd',
      dasharray: [3, 2],
      width: 2,
    },
  },
  {
    id: 'zoom_needed',
    name: 'Auf dieser Zoomstufe können die Daten nicht angezeigt werden',
    style: {
      type: 'line',
      color: 'gray',
    },
  },
]

export const subcat_radinfra_oneway: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Verkehrsrichtung',
  ui: 'checkbox',
  sourceId: source,
  styles: [
    {
      id: 'default',
      name: 'Verkehrsrichtung', // field hidden
      layers: wrapSourceLayers({
        layers: withBikelaneVisualLineOffset(layers_radinfra_oneway),
        source,
        sourceLayer,
      }),
      legends: bikelanesOnewayLegend,
    },
  ],
}
