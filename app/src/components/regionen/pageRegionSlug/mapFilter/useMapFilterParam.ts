import { useSearch } from '@tanstack/react-router'
import { useRegionSearchNavigation } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useRegionSearchNavigation'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import {
  compactMapFilterParam,
  type MapFilterParam,
  mapFilterParamAfterChange,
} from './mapFilterParam'

/** Read the map filter (`filter` JSON). Route-agnostic: every mode and the map layers read it. */
export const useMapFilterParamValue = () =>
  useSearch({ strict: false, select: (search) => search[searchParamsRegistry.filter] }) ?? {}

/** Read/update the map filter. Updates preserve other params and replace history. */
export const useMapFilterParam = () => {
  const mapFilter = useMapFilterParamValue()
  const { updateSearch } = useRegionSearchNavigation()

  // The param of the URL at the time of the update, so two updates in a row (two quick clicks)
  // both count.
  const update = (next: (current: MapFilterParam) => MapFilterParam | undefined) => {
    updateSearch(
      (search) => ({
        [searchParamsRegistry.filter]: next(search[searchParamsRegistry.filter] ?? {}),
      }),
      { replace: true },
    )
  }

  /** Changes the conditions; a pause ends when it has to (`mapFilterParamAfterChange`). */
  const updateMapFilterParam = (next: (current: MapFilterParam) => MapFilterParam) =>
    update((current) => mapFilterParamAfterChange(current, next(current)))

  const setMapFilterPaused = (paused: boolean) =>
    update((current) => compactMapFilterParam({ ...current, off: paused || undefined }))

  const setMapFilterUnmatchedHidden = (hidden: boolean) =>
    update((current) =>
      compactMapFilterParam({ ...current, unmatched: hidden ? ('hidden' as const) : undefined }),
    )

  return { mapFilter, updateMapFilterParam, setMapFilterPaused, setMapFilterUnmatchedHidden }
}
