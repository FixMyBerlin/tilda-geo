import { TrashIcon } from '@heroicons/react/24/outline'
import { twJoin } from 'tailwind-merge'
import { Tooltip } from '@/components/shared/Tooltip/Tooltip'
import { playwrightTestId } from '@/components/shared/utils/playwright'
import { mobileControlButtonClassName } from '../mobile/mobileControlButton.const'
import { useMapFilterAddedKeysActions } from './map-filter-added-keys-store'
import { useMapFilterChipsBottomActions } from './map-filter-chips-bottom-store'
import { MapFilterChip } from './MapFilterChip'
import { withSubKeys } from './mapFilterKeys'
import { useMapFilterChips } from './useMapFilterChips'

type Props = {
  className?: string
}

export const MapFilterChips = ({ className }: Props) => {
  const { chips, setCondition, clearAllConditions, paused } = useMapFilterChips()
  const { keep, opened, remove, clear } = useMapFilterAddedKeysActions()
  const { report, unregister } = useMapFilterChipsBottomActions()
  if (chips.length === 0) return null
  const showDatasetName = new Set(chips.map(({ dataset }) => dataset.id)).size > 1

  return (
    <div
      ref={(node) => {
        if (!node) return
        // The chips sit in one positioned row of the map box (desktop: the top row, mobile: the header).
        const observer = new ResizeObserver(() => {
          const row = node.offsetParent instanceof HTMLElement ? node.offsetParent.offsetTop : 0
          report(node, row + node.offsetTop + node.offsetHeight)
        })
        observer.observe(node)
        return () => {
          observer.disconnect()
          unregister(node)
        }
      }}
      data-testid={playwrightTestId('map-filter-chips')}
      className={twJoin(
        'group/chips pointer-events-none flex flex-wrap gap-2 *:pointer-events-auto',
        // The chips can still be opened, so only their text is pale, not the buttons.
        paused && '[&_[aria-expanded]>*]:opacity-45',
        className,
      )}
    >
      {chips.map(({ dataset, filterKey, conditions, openOnMount }) => (
        <MapFilterChip
          key={`${dataset.id}--${filterKey.key}`}
          dataset={dataset}
          filterKey={filterKey}
          conditions={conditions}
          openOnMount={openOnMount}
          onOpenedOnMount={opened}
          showDatasetName={showDatasetName}
          onChange={(key, next) => {
            // A tag set back to "Alle" keeps its chip, so it can be set again.
            if (next === undefined) keep(dataset.id, filterKey.key)
            setCondition(dataset.id, key, next)
          }}
          onRemove={() => {
            remove(dataset.id, filterKey.key)
            for (const { key } of withSubKeys(filterKey)) setCondition(dataset.id, key, undefined)
          }}
        />
      ))}
      {chips.length > 1 ? (
        <Tooltip text="Alle Filter löschen" placement="bottom">
          <button
            type="button"
            data-clear-all
            aria-label="Alle Filter löschen"
            onClick={() => {
              clear()
              clearAllConditions()
            }}
            className={twJoin(mobileControlButtonClassName, 'size-8.5')}
          >
            <TrashIcon className="size-4" aria-hidden="true" />
          </button>
        </Tooltip>
      ) : null}
    </div>
  )
}
