import type { FileMapDataSubcategory } from '../types'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'
import { landuseTypes, layers_ziele_plus_landuse } from './layers/ziele_plus_landuse'

const subcatId = 'poiPlusLanduse'
export type SubcatPoiPlusLanduseId = typeof subcatId
export type SubcatPoiPlusLanduseStyleIds = 'default'

export const subcat_poi_plus_landuse: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Wohn- und Gewerbegebiete',
  ui: 'checkbox',
  sourceId: 'atlas_landuse',
  styles: [
    {
      id: 'default',
      name: 'Standard',
      layers: wrapSourceLayers({
        layers: layers_ziele_plus_landuse,
        source: 'atlas_landuse',
        sourceLayer: 'landuse',
      }),
      legends: [
        {
          id: 'residential',
          name: 'Wohngegend',
          filter: { table: 'landuse', key: 'landuse', condition: landuseTypes.residential },
          style: { type: 'fill', color: '#fdd4c4' },
        },
        {
          id: 'non-residential',
          name: 'Gewerbe',
          filter: { table: 'landuse', key: 'landuse', condition: landuseTypes.nonResidential },
          style: { type: 'fill', color: '#cec0fb' },
        },
      ],
    },
  ],
}
