import { useDebouncedValue } from '@tanstack/react-pacer'
import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'
import { getMapFilterValueCountsFn } from '@/server/mapFilter/mapFilter.functions'
import { useMapViewportBbox } from '../modes/useMapViewportBbox'
import type { MapFilterDataset } from './useMapFilter'
import { useMapFilterParamValue } from './useMapFilterParam'

/** Further out a count reads too many rows (the server refuses views larger than about zoom 10). */
const MAP_FILTER_COUNTS_MIN_ZOOM = 11

/**
 * For a tag of a table on the map: per value how many features of the map view match the
 * conditions on the other tags, and how many match all of them. While the map moves the counts
 * before stay. Static datasets and a missing dataset are not counted.
 */
export const useMapFilterValueCounts = (dataset: MapFilterDataset | undefined, key: string) => {
  const regionSlug = useRegionSlug()
  const [bbox] = useDebouncedValue(useMapViewportBbox(), { wait: 400 })
  const { mapParam } = useMapParam()
  const table =
    dataset?.kind === 'tilda' &&
    dataset.active &&
    mapParam.zoom >= Math.max(dataset.minzoom, MAP_FILTER_COUNTS_MIN_ZOOM)
      ? dataset.table.table
      : undefined
  const filterParam = useMapFilterParamValue()
  const param = dataset ? filterParam.by?.[dataset.id] : undefined

  const query = useQuery({
    queryKey: ['mapFilterValueCounts', regionSlug, table, key, bbox, param] as const,
    queryFn:
      bbox && table
        ? ({ signal }) =>
            getMapFilterValueCountsFn({ data: { regionSlug, table, key, bbox, param }, signal })
        : skipToken,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  // A disabled query keeps its last data: not counted, so no counts.
  return table ? query.data : undefined
}
