import type { FileMapDataSubcategory } from '../types'
import { layers_bikelanes_plus_routes, routeNetworks } from './layers/bikelanes_plus_routes'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

const subcatId = 'bikelanes_plus_routes'
const source = 'atlas_bikeroutes'
const sourceLayer = 'bikeroutes'
export type SubcatBikelanesPlusRoutesId = typeof subcatId
export type SubcatBikelanesPlusRoutesStyleIds = 'default'

export const subcat_bikelanes_plus_routes: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Radrouten',
  ui: 'checkbox',
  sourceId: source,
  styles: [
    {
      id: 'default',
      name: 'Radrouten',
      layers: wrapSourceLayers({
        layers: layers_bikelanes_plus_routes,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'ncn-icn',
          name: 'Nationale / Internationale Routen',
          filter: { table: sourceLayer, key: 'network', condition: routeNetworks.national },
          style: {
            type: 'line',
            color: 'rgba(51, 240, 92, 0.85)',
          },
        },
        {
          id: 'rcn',
          name: 'Regionale Routen',
          filter: { table: sourceLayer, key: 'network', condition: routeNetworks.regional },
          style: {
            type: 'line',
            color: 'rgba(51, 117, 240, 0.54)',
          },
        },
        {
          id: 'lcn',
          name: 'Lokale Routen',
          filter: { table: sourceLayer, key: 'network', condition: routeNetworks.local },
          style: {
            type: 'line',
            color: 'rgba(51, 186, 240, 0.54)',
          },
        },
        {
          id: 'rsv',
          name: 'Radschnellverbindung',
          style: {
            type: 'line',
            color: '#fabd05',
          },
        },
      ],
    },
  ],
}
