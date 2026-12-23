import type { MapDataCategoryConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/type'
import type { SourcesId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import type { FileMapDataSubcategoryStyleLayer } from '@/components/regionen/pageRegionSlug/mapData/types'
import {
  createLayerKeyTilda,
  createSourceKeyTilda,
} from '@/components/regionen/pageRegionSlug/utils/sourceKeyUtils/sourceKeyUtilsTilda'

/**
 * The layers of the TILDA styles that are switched on, by source and table. A subcategory in
 * several categories is on the map once, with the source of its first category, whichever of them is
 * switched on (`buildTildaLayerEntries`), so a selected feature is the same one in color and in grey.
 */
export const tildaStyledLayersOnMap = (categories: MapDataCategoryConfig[]) => {
  const firstSource = new Map<string, string>()
  const seen = new Set<string>()
  const byTable = new Map<
    string,
    {
      source: string
      sourceId: SourcesId
      sourceLayer: string
      layers: FileMapDataSubcategoryStyleLayer[]
    }
  >()
  for (const category of categories) {
    for (const { id, sourceId, styles } of category.subcategories) {
      const source = firstSource.get(id) ?? createSourceKeyTilda(category.id, sourceId, id)
      firstSource.set(id, source)
      if (!category.active) continue
      for (const style of styles) {
        if (!style.active) continue
        for (const layer of style.layers ?? []) {
          const layerKey = createLayerKeyTilda(sourceId, id, style.id, layer.id)
          if (seen.has(layerKey)) continue
          seen.add(layerKey)
          const sourceLayer = layer['source-layer']
          const key = `${source}--${sourceLayer}`
          const entry = byTable.get(key) ?? { source, sourceId, sourceLayer, layers: [] }
          entry.layers.push(layer)
          byTable.set(key, entry)
        }
      }
    }
  }
  return [...byTable.values()]
}
