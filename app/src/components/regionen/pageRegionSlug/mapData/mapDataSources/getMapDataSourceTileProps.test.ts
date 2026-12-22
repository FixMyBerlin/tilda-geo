import { describe, expect, test } from 'vitest'
import { getMapDataSourceTileProps } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/getMapDataSourceTileProps'
import { getMapDataSourceTilesUrl } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/getMapDataSourceTilesUrl'
import { sources } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import { hasExplicitTilesUrl } from '@/components/regionen/pageRegionSlug/mapData/types'

describe('getMapDataSourceTileProps', () => {
  test('our own tiles are MLT, external tiles stay MVT with an unchanged URL', () => {
    expect(sources.some((source) => hasExplicitTilesUrl(source))).toBe(true)

    for (const source of sources) {
      const url = getMapDataSourceTilesUrl(source)
      expect(getMapDataSourceTileProps(source, { cacheless: false })).toEqual(
        hasExplicitTilesUrl(source)
          ? { tiles: [url], encoding: 'mvt' }
          : { tiles: [`${url}?encoding=mlt`], encoding: 'mlt' },
      )
    }
  })
})
