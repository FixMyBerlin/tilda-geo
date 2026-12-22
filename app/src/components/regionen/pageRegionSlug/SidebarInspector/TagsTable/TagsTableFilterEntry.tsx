import { FunnelIcon } from '@heroicons/react/16/solid'
import type React from 'react'
import { useId } from 'react'
import { twJoin } from 'tailwind-merge'
import type { MapFilterPatch } from '../../mapFilter/mapFilterPatch'
import { useMapFilterPatch } from '../../mapFilter/useMapFilterPatch'
import {
  useInspectorPreviewsOnHover,
  useMapFilterShiftHeld,
} from '../../mapFilter/useMapFilterShiftHeld'

type Props = {
  /** What the entry filters the map by; empty when it cannot, then the entry is plain. */
  patch: MapFilterPatch
  children: React.ReactNode
}

const FilterEntry = ({ patch, children }: Props) => {
  const { isSet, toggle, hoverProps } = useMapFilterPatch(patch, {
    previewOn: 'shift',
  })
  const id = useId()
  const isShiftHeld = useMapFilterShiftHeld()
  const previewsOnHover = useInspectorPreviewsOnHover()

  return (
    <div
      {...hoverProps}
      // ⇧ + click filters in place of what the value does on click, e.g. open its hint.
      onClickCapture={(event) => {
        if (!isShiftHeld || !event.shiftKey) return
        event.preventDefault()
        event.stopPropagation()
        toggle()
      }}
      // ⇧ + click would extend the text selection.
      onMouseDown={(event) => isShiftHeld && event.shiftKey && event.preventDefault()}
      className={twJoin(
        // The highlight is a layer behind the value, so nothing moves: around the funnel, and it ends
        // before the hint icon.
        'group/entry relative isolate before:absolute before:-inset-y-0.5 before:right-6 before:-left-1 before:-z-10 before:rounded-sm @[350px]/table:before:-left-4',
        isSet
          ? 'text-gray-900 before:bg-yellow-100'
          : previewsOnHover && 'hover:text-gray-900 hover:before:bg-gray-100',
      )}
    >
      {/* In the gap left of the value, so nothing moves when it shows; right in the stacked layout,
          which has no gap. */}
      <button
        type="button"
        id={`${id}-button`}
        aria-labelledby={`${id}-button ${id}-value`}
        onClick={toggle}
        aria-pressed={isSet}
        aria-label="Karte nach diesem Wert filtern"
        title="Karte nach diesem Wert filtern"
        className={twJoin(
          'absolute top-0 right-7 flex h-4 cursor-pointer items-center rounded-xs before:absolute before:-inset-2 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-yellow-500 @[350px]/table:right-auto @[350px]/table:-left-3.5 pointer-fine:before:hidden',
          isSet
            ? 'text-yellow-600'
            : 'text-gray-400 group-hover/entry:text-gray-700 focus-visible:text-gray-700',
          !isSet &&
            !isShiftHeld &&
            (previewsOnHover
              ? 'opacity-0 group-hover/entry:opacity-100 pointer-coarse:opacity-100'
              : 'pointer-events-none opacity-0'),
        )}
      >
        <FunnelIcon aria-hidden className="size-3" />
      </button>
      <div id={`${id}-value`}>{children}</div>
    </div>
  )
}

/**
 * An inspector value that filters the map. At rest it looks like any value. ⇧ shows the funnel and,
 * over the value, previews it on the map; ⇧ + click or a click on the funnel sets or removes the
 * filter (chip and link). Once the map is filtered, funnel and preview show on hover without ⇧.
 * For an entry that is only there to filter, see `TagsTableFilterRow`.
 */
export const TagsTableFilterEntry = (props: Props) =>
  Object.keys(props.patch).length > 0 ? <FilterEntry {...props} /> : <>{props.children}</>
