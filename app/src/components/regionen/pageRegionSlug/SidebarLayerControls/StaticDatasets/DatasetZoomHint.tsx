import type { RegionDataset } from '@/server/uploads/queries/getUploadsForRegion.server'
import { useIncompleteTiles } from '../../zoomHint/useIncompleteTiles'
import { ZoomInfoIcon } from '../../zoomHint/ZoomInfoIcon'

type Props = { dataset: Pick<RegionDataset, 'mapRenderFormat' | 'mapRenderUrl'> }

/** Next to the title of a selected dataset while the map leaves out some of its objects. */
export const DatasetZoomHint = ({ dataset }: Props) => {
  const incomplete = useIncompleteTiles(
    dataset.mapRenderFormat === 'pmtiles' ? dataset.mapRenderUrl : undefined,
  )
  if (!incomplete) return null
  return (
    <ZoomInfoIcon
      className="size-4 flex-none text-gray-700"
      title={`Die Karte zeigt hier nur einen Teil der Objekte. ${incomplete}`}
    />
  )
}
