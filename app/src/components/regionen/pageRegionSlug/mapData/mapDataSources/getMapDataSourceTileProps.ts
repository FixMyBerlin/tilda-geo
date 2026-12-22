import { getMapDataSourceTilesUrl } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/getMapDataSourceTilesUrl'
import {
  hasExplicitTilesUrl,
  type MapDataSource,
} from '@/components/regionen/pageRegionSlug/mapData/types'
import { getCachelessTilesUrl } from '@/components/shared/utils/getCachelessTilesUrl'
import { mltTileUrl } from '@/components/shared/utils/mltTileUrl'

/**
 * `tiles` and `encoding` for the vector `<Source>` of a `MapDataSource`: MLT from our own Martin,
 * MVT from external providers.
 */
export const getMapDataSourceTileProps = (
  source: MapDataSource<string>,
  { cacheless }: { cacheless: boolean },
) => {
  const url = getMapDataSourceTilesUrl(source)
  if (hasExplicitTilesUrl(source)) return { tiles: [url], encoding: 'mvt' as const }
  return {
    tiles: [mltTileUrl(getCachelessTilesUrl({ url, cacheless }))],
    encoding: 'mlt' as const,
  }
}
