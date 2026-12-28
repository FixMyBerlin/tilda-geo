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

  // The param of the URL at the time of the update, so two updates in a row (two quick clicks)
  // both count.
  const update = (next: (current: MapFilterParam) => MapFilterParam) => {
    updateSearch(
      (search) => ({
        [searchParamsRegistry.filter]: compactMapFilterParam(
          next(search[searchParamsRegistry.filter] ?? {}),
        ),
      }),
      { replace: true },
    )
  }

  /** Changes the conditions; how the map shows the rest stays until the last one is gone. */
  const updateMapFilterParam = (next: (current: MapFilterParam) => Pick<MapFilterParam, 'by'>) =>
    update((current) => ({ ...current, by: next(current).by }))

  const setMapFilterUnmatchedHidden = (hidden: boolean) =>
    update((current) => ({ ...current, unmatched: hidden ? 'hidden' : undefined }))

  return { mapFilter, updateMapFilterParam, setMapFilterUnmatchedHidden }
}
