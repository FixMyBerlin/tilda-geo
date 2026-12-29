import { Tooltip } from '@/components/shared/Tooltip/Tooltip'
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
  const text = `Die Karte zeigt hier nur einen Teil der Objekte. ${incomplete}`
  return (
    <Tooltip as="span" text={text} className="flex-none">
      <ZoomInfoIcon className="size-4 text-gray-700" role="img" aria-label={text} />
    </Tooltip>
  )
}
