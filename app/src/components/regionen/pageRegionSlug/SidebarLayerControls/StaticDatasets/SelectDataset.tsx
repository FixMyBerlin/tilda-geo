import { twJoin } from 'tailwind-merge'
import { useDataParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useDataParam'
import type { RegionDataset } from '@/server/uploads/queries/getUploadsForRegion.server'
import { createSourceKeyStaticDatasets } from '../../utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { staticDatasetFullName } from '../../utils/staticDatasetFullName'
import { DatasetInfoPanel } from './DatasetInfoPanel'
import { DatasetZoomHint } from './DatasetZoomHint'
import { StaticDatasetRowLabel } from './StaticDatasetRowLabel'

export const SelectDataset = ({ dataset }: { dataset: RegionDataset }) => {
  const key = createSourceKeyStaticDatasets(dataset.id, dataset.subId)
  const { dataParam, setDataParam } = useDataParam()
  const selected = dataParam.includes(key)

  const handleClick = () => {
    if (selected) {
      setDataParam(dataParam.filter((param) => param !== key))
    } else {
      setDataParam([...dataParam, key])
    }
  }

  return (
    <li key={key}>
      <button
        type="button"
        className={twJoin(
          'relative w-full cursor-pointer px-2 py-[5px] text-left leading-tight text-gray-900 select-none',
          selected ? 'bg-yellow-400' : 'hover:bg-yellow-50',
        )}
        onClick={handleClick}
        aria-pressed={selected}
        // Tooltip only while a line is cut off
        title={
          !selected && (dataset.pretitle || dataset.subtitle)
            ? staticDatasetFullName(dataset)
            : undefined
        }
      >
        <StaticDatasetRowLabel
          pretitle={dataset.pretitle}
          title={dataset.title}
          subtitle={dataset.subtitle}
          selected={selected}
          isPublic={dataset.public}
          hint={selected && <DatasetZoomHint dataset={dataset} />}
        />
      </button>
      {selected && <DatasetInfoPanel dataset={dataset} />}
    </li>
  )
}
