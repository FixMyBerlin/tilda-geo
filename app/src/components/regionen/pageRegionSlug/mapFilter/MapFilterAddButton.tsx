import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/16/solid'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import { FunnelIcon } from '@heroicons/react/24/outline'
import { useState } from 'react'
import { twJoin } from 'tailwind-merge'
import { mapOverlayMenuClassName } from '../mapOverlayChrome.const'
import {
  mapControlIconClassName,
  mobileMapIconButtonClassName,
} from '../mobile/mobileControlButton.const'
import { modeFilterMenuHeadingClassName } from '../modes/modePanel.const'
import { useMapFilterAddedKeysActions } from './map-filter-added-keys-store'
import type { MapFilterKey } from './mapFilterKeys'
import { useMapFilterChips } from './useMapFilterChips'

const kindHint = {
  enum: 'Werte',
  mixed: 'Werte',
  list: 'Werte',
  number: 'Zahl',
  text: 'Text',
  ids: 'Liste',
} satisfies Record<MapFilterKey['kind'], string>

const rowClassName =
  'flex w-full cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-left text-sm text-gray-700 hover:bg-yellow-50 focus:bg-yellow-50 focus:outline-none sm:py-1.5 sm:text-xs'

type KeyRowProps = { filterKey: MapFilterKey; onPick: () => void }

const KeyRow = ({ filterKey, onPick }: KeyRowProps) => (
  <button type="button" onClick={onPick} className={rowClassName}>
    <span className="min-w-0">{filterKey.label}</span>
    <span className="shrink-0 text-[11px] text-gray-400">{kindHint[filterKey.kind]}</span>
  </button>
)

const groupHeadingClassName = 'px-3 pt-2 pb-0.5 text-[11px] font-semibold text-gray-500'

type PanelProps = {
  addable: ReturnType<typeof useMapFilterChips>['addable']
  onPick: (datasetId: string, key: string) => void
  /** Kept by the button across openings, so a tag is added to several data sets in a row. */
  query: string
  onQueryChange: (query: string) => void
}

const MapFilterAddPanel = ({ addable, onPick, query, onQueryChange: setQuery }: PanelProps) => {
  const single = addable.length === 1 ? addable[0] : undefined
  const [openDatasetId, setOpenDatasetId] = useState(single?.dataset.id)
  const open = addable.find(({ dataset }) => dataset.id === openDatasetId)
  const needle = query.trim().toLowerCase()

  const searchGroups = needle
    ? (open ? [open] : addable)
        .map(({ dataset, keys }) => ({
          dataset,
          keys: keys.filter(
            (filterKey) =>
              filterKey.label.toLowerCase().includes(needle) ||
              filterKey.key.toLowerCase().includes(needle),
          ),
        }))
        .filter(({ keys }) => keys.length > 0)
    : undefined

  return (
    <>
      <div className={twJoin(modeFilterMenuHeadingClassName, 'items-start gap-1 px-2')}>
        {open && !single ? (
          <button
            type="button"
            onClick={() => {
              setOpenDatasetId(undefined)
              setQuery('')
            }}
            aria-label="Zurück zu allen Datensätzen"
            className="-my-1 flex shrink-0 cursor-pointer items-center rounded p-1 text-gray-600 hover:bg-gray-200"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <FunnelIcon className="mt-px ml-1 size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="min-w-0 flex-1">{open ? open.dataset.name : 'Filter hinzufügen'}</span>
      </div>
      <div className="grid grid-cols-1 px-2 pb-1">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          // A search from the last opening is selected, so typing or Backspace replaces it.
          autoFocus
          onFocus={(event) => event.target.select()}
          placeholder="Merkmal suchen …"
          aria-label="Merkmal suchen"
          className="col-start-1 row-start-1 block w-full rounded-md border-0 bg-white py-1.5 pr-8 pl-8 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:ring-0 focus:outline-2 focus:-outline-offset-2 focus:outline-yellow-500 sm:text-sm/6 [&::-webkit-search-cancel-button]:hidden"
        />
        <MagnifyingGlassIcon
          aria-hidden="true"
          className="pointer-events-none col-start-1 row-start-1 ml-2.5 size-4 self-center text-gray-400"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Suche leeren"
            className="col-start-1 row-start-1 mr-1.5 flex cursor-pointer items-center self-center justify-self-end rounded p-1 text-gray-400 hover:text-gray-700"
          >
            <XMarkIcon aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      {addable.length === 0 ? (
        <p className="px-3 py-2 text-xs text-gray-500">
          Schalten Sie links Daten ein, die gefiltert werden können.
        </p>
      ) : searchGroups ? (
        searchGroups.length === 0 ? (
          <p className="px-3 py-2 text-xs text-gray-500">Kein Merkmal gefunden.</p>
        ) : (
          searchGroups.map(({ dataset, keys }) => (
            <section key={dataset.id} aria-label={dataset.name}>
              {open ? null : <h3 className={groupHeadingClassName}>{dataset.name}</h3>}
              {keys.map((filterKey) => (
                <KeyRow
                  key={filterKey.key}
                  filterKey={filterKey}
                  onPick={() => onPick(dataset.id, filterKey.key)}
                />
              ))}
            </section>
          ))
        )
      ) : open ? (
        open.keys.map((filterKey) => (
          <KeyRow
            key={filterKey.key}
            filterKey={filterKey}
            onPick={() => onPick(open.dataset.id, filterKey.key)}
          />
        ))
      ) : (
        addable.map(({ dataset, keys, chipCount }) => (
          <button
            key={dataset.id}
            type="button"
            onClick={() => setOpenDatasetId(dataset.id)}
            className={twJoin(rowClassName, 'items-center')}
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{dataset.name}</span>
              <span className="text-[11px] text-gray-500">
                {keys.length} Merkmale
                {chipCount > 0 ? (
                  <span className="font-medium text-gray-900"> · {chipCount} aktiv</span>
                ) : null}
              </span>
            </span>
            <ChevronRightIcon className="size-4 shrink-0 text-gray-400" aria-hidden="true" />
          </button>
        ))
      )}
    </>
  )
}

export const MapFilterAddButton = () => {
  const { addable, hasDatasets } = useMapFilterChips()
  const { add } = useMapFilterAddedKeysActions()
  const [query, setQuery] = useState('')
  if (!hasDatasets) return null

  return (
    <Popover className="relative shrink-0">
      <PopoverButton
        aria-label="Filter hinzufügen"
        title="Filter hinzufügen"
        className={mobileMapIconButtonClassName}
      >
        <FunnelIcon className={mapControlIconClassName} aria-hidden="true" />
      </PopoverButton>
      <PopoverPanel
        anchor="bottom start"
        className={twJoin(
          'z-40 max-h-[min(28rem,70vh)] w-72 max-w-[calc(100vw-1rem)] overflow-auto pb-1 [--anchor-gap:4px]',
          mapOverlayMenuClassName,
        )}
      >
        {({ close }) => (
          <MapFilterAddPanel
            addable={addable}
            query={query}
            onQueryChange={setQuery}
            onPick={(datasetId, key) => {
              add(datasetId, key)
              close()
            }}
          />
        )}
      </PopoverPanel>
    </Popover>
  )
}
