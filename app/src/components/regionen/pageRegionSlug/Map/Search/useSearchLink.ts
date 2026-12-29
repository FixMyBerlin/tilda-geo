import { useQueryClient } from '@tanstack/react-query'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import { useRegionSearchNavigation } from '../../hooks/useQueryState/useRegionSearchNavigation'
import { useRegion } from '../../regionUtils/useRegion'
import { directSearchQueryOptions } from './directSearchQueryOptions'
import { flyToFeature, isReachable } from './searchResultCamera'
import { useSearchResultStore } from './useSearchResultStore'

/**
 * Flies to the coordinates or the OSM id of a `?search=` link once the map is loaded.
 * `PlaceSearch` starts with the same input and shows the results or why there are none.
 */
export const useSearchLink = () => {
  const region = useRegion()
  const queryClient = useQueryClient()
  const setResultFeature = useSearchResultStore((state) => state.setFeature)
  const { search, updateSearch } = useRegionSearchNavigation()
  const input = search[searchParamsRegistry.search]

  const openSearchLink = async (map: MapLibreMap) => {
    if (!input || !region.showSearch) return
    // Remove the param, so a reload or a shared link keeps the view the user moved to.
    updateSearch({ [searchParamsRegistry.search]: undefined }, { replace: true })
    try {
      const feature = await queryClient.fetchQuery(directSearchQueryOptions(input))
      if (!feature || !isReachable(map, feature)) return
      setResultFeature(feature)
      flyToFeature(map, feature)
    } catch {
      // `PlaceSearch` shows the error.
    }
  }

  return { openSearchLink }
}
