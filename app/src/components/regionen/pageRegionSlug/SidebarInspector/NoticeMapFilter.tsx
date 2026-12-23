import { FunnelIcon } from '@heroicons/react/24/outline'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { mapFilterFailedConditions } from '../mapFilter/mapFilterConditions'
import { useMapFilter } from '../mapFilter/useMapFilter'

type Props = {
  /** The id of the dataset in the map filter. */
  datasetId: string | undefined
  properties: Record<string, unknown>
}

/** Why a feature is grey on the map: the tags whose condition in the map filter it does not match. */
export const NoticeMapFilter = ({ datasetId, properties }: Props) => {
  const { datasets, paused } = useMapFilter()
  const { mapParam } = useMapParam()
  const dataset = datasets.find(({ id }) => id === datasetId)
  // Further out the map shows all data, and its tiles do not hold every tag.
  if (!dataset || paused || mapParam.zoom < dataset.minzoom) return null
  const failedKeys = new Set(
    mapFilterFailedConditions(dataset.conditions, properties).map(({ key }) => key),
  )
  const labels = dataset.keys.flatMap((filterKey) => [
    ...(failedKeys.has(filterKey.key) ? [filterKey.label] : []),
    ...filterKey.subKeys
      .filter((subKey) => failedKeys.has(subKey.key))
      .map((subKey) => `${filterKey.label} (${subKey.label})`),
  ])
  if (labels.length === 0) return null

  return (
    <p className="flex items-start gap-1.5 border-b border-gray-200 bg-gray-50 px-2 py-1.5 text-xs text-gray-600">
      <FunnelIcon className="size-4 shrink-0 text-gray-500" aria-hidden="true" />
      Passt nicht zum Filter: {labels.join(', ')}
    </p>
  )
}
