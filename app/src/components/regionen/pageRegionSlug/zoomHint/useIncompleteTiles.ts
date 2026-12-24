import { useQuery } from '@tanstack/react-query'
import { PMTiles } from 'pmtiles'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { tilesCompleteZoom } from './tilesCompleteZoom'

const readCompleteZoom = async (url: string) => {
  const file = new PMTiles(url)
  const [{ maxZoom }, metadata] = await Promise.all([file.getHeader(), file.getMetadata()])
  // A query must not return `undefined`.
  return tilesCompleteZoom(metadata, maxZoom) ?? null
}

/**
 * Whether the map leaves out objects of a PMTiles file at the current zoom, with a sentence on when
 * it shows all. `undefined` when it shows all, the file does not say, or there is no `url`.
 */
export const useIncompleteTiles = (url: string | undefined) => {
  const { mapParam } = useMapParam()
  const { data: completeZoom } = useQuery({
    queryKey: ['tilesCompleteZoom', url],
    queryFn: () => readCompleteZoom(url ?? ''),
    enabled: url !== undefined,
    staleTime: Number.POSITIVE_INFINITY,
    // Only a hint: without it the map works the same.
    retry: false,
  })
  if (completeZoom == null || mapParam.zoom >= completeZoom) return undefined
  return Number.isFinite(completeZoom)
    ? `Alle Objekte sind ab Zoomstufe ${completeZoom} sichtbar.`
    : 'Auch bei der höchsten Zoomstufe sind nicht alle Objekte sichtbar.'
}
