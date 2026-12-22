import { FunnelIcon } from '@heroicons/react/16/solid'
import type React from 'react'
import { twJoin } from 'tailwind-merge'
import type { MapFilterPatch } from '../../mapFilter/mapFilterPatch'
import { useMapFilterPatch } from '../../mapFilter/useMapFilterPatch'
import { TagsTableOsmLink } from './TagsTableOsmLink'

type Props = {
  /** What the row filters the map by; empty when it cannot, then the row is plain. */
  patch: MapFilterPatch
  osmHref?: string
  children: React.ReactNode
}

// Rows touch: over a gap the map would flash unfiltered.
const rowClass = 'min-w-0 flex-1 py-0.5 pr-1'

const FilterButton = ({ patch, children }: Pick<Props, 'patch' | 'children'>) => {
  const { isSet, toggle, hoverProps } = useMapFilterPatch(patch, { previewOn: 'hover' })

  return (
    <button
      type="button"
      {...hoverProps}
      onClick={toggle}
      aria-pressed={isSet}
      title="Karte nach diesem Eintrag filtern"
      className={twJoin(
        rowClass,
        // The outline is inside, as a `MotionCollapse` around the list cuts off what is outside.
        'group/row flex cursor-pointer items-start gap-1 rounded-sm text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-yellow-500',
        isSet ? 'bg-yellow-100 text-gray-900' : 'hover:bg-gray-100 hover:text-gray-900',
      )}
    >
      <span className="flex h-lh w-3.5 shrink-0 items-center justify-center">
        <FunnelIcon
          aria-hidden
          className={twJoin(
            'size-3',
            isSet ? 'text-yellow-600' : 'text-gray-400 group-hover/row:text-gray-700',
          )}
        />
      </span>
      <span className="min-w-0">{children}</span>
    </button>
  )
}

/**
 * A list entry that is only there to filter the map, e.g. a route. Like a legend entry, hovering
 * previews it and a click sets or removes the filter. The link to OSM is apart from both.
 */
export const TagsTableFilterRow = ({ patch, osmHref, children }: Props) => (
  <li className="flex items-start">
    {Object.keys(patch).length > 0 ? (
      <FilterButton patch={patch}>{children}</FilterButton>
    ) : (
      <div className={twJoin(rowClass, 'pl-4.5')}>{children}</div>
    )}
    {osmHref && <TagsTableOsmLink href={osmHref} />}
  </li>
)
