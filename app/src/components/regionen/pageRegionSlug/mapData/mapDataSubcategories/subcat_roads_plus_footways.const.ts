import type { FileMapDataSubcategory } from '../types'
import { layers_roads_plus_fusswege, pathTypes } from './layers/roads_plus_fusswege'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'
import { wayIconLayers } from './layers/wayIconLayers'

const subcatId = 'roads_plus_footways'
const source = 'atlas_roadsPathClasses'
const sourceLayer = 'roadsPathClasses'
export type SubcatRoadsPlusFootwaysId = typeof subcatId
export type SubcatRoadsPlusFootwaysStyleIds = 'default'
export const subcat_roads_plus_footways: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Fußweg, Pfad, Sonderweg, u.a.',
  ui: 'checkbox',
  sourceId: source,
  styles: [
    {
      id: 'default',
      name: 'Fußweg, Pfad, Sonderweg, u.a.',
      layers: [
        ...wrapSourceLayers({
          layers: layers_roads_plus_fusswege,
          source,
          sourceLayer,
        }),
        ...wayIconLayers({ source, sourceLayer }),
      ],
      legends: [
        {
          id: 'foot-bike',
          name: 'Fuß- oder Radweg',
          filter: { table: sourceLayer, key: 'road', condition: pathTypes.footOrBike },
          style: { type: 'line', color: '#c8aad5', width: 2 },
        },
        {
          id: 'track',
          name: 'Feld- oder Waldweg',
          filter: { table: sourceLayer, key: 'road', condition: pathTypes.track },
          style: { type: 'line', color: '#b4aac0', width: 2 },
        },
      ],
    },
  ],
}
