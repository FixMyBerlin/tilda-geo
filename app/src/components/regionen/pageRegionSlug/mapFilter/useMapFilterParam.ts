import { useSearch } from '@tanstack/react-router'
import { useRegionSearchNavigation } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useRegionSearchNavigation'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import { compactMapFilterParam, type MapFilterParam } from './mapFilterParam'

/** Read the map filter (`filter` JSON). Route-agnostic: every mode and the map layers read it. */
export const useMapFilterParamValue = () =>
  useSearch({ strict: false, select: (search) => search[searchParamsRegistry.filter] }) ?? {}

/** Read/update the map filter. Updates preserve other params and replace history. */
export const useMapFilterParam = () => {
  const mapFilter = useMapFilterParamValue()
  const { updateSearch } = useRegionSearchNavigation()

  /**
   * `next` gets the param of the URL at the time of the update, so two updates in a row (two
   * quick clicks) both count.
   */
  const updateMapFilterParam = (next: (current: MapFilterParam) => MapFilterParam) => {
    updateSearch(
      (search) => ({
        [searchParamsRegistry.filter]: compactMapFilterParam(
          next(search[searchParamsRegistry.filter] ?? {}),
        ),
      }),
      { replace: true },
    )
  }

  return { mapFilter, updateMapFilterParam }
}
