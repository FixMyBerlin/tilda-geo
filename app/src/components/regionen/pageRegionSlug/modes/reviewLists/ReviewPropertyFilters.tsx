import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react'
import {
  AdjustmentsHorizontalIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { useState } from 'react'
import { twJoin } from 'tailwind-merge'
import { mapOverlayMenuClassName } from '../../mapOverlayChrome.const'
import { ModeFilterPopover } from '../ModeFilterPopover'
import { modeFilterMenuHeadingClassName, modePanelFilterControlClassName } from '../modePanel.const'
import {
  conditionRange,
  conditionValues,
  propertyFilterConditionSummary,
  rangeCondition,
  valuesCondition,
  type PropertyFilterCondition,
  type PropertyFilterConditions,
} from '../propertyFilter/propertyFilterCondition'
import {
  initialPropertyFilterRangeMode,
  PropertyFilterRange,
} from '../propertyFilter/PropertyFilterRange'
import { PropertyFilterValues } from '../propertyFilter/PropertyFilterValues'
import { useShownPropertyFilterKeys } from '../propertyFilter/useShownPropertyFilterKeys'
import type { ReviewPropertyFilterKey } from './reviewEntryPropertyFilters'

const FilterIcon = AdjustmentsHorizontalIcon

type FilterProps = {
  filterKey: ReviewPropertyFilterKey
  openOnMount: boolean
  condition: PropertyFilterCondition | undefined
  onChange: (condition: PropertyFilterCondition | undefined) => void
  onRemove: () => void
}

const ReviewPropertyFilter = ({
  filterKey,
  openOnMount,
  condition,
  onChange,
  onRemove,
}: FilterProps) => {
  const range = conditionRange(condition)
  const [rangeMode, setRangeMode] = useState(() => initialPropertyFilterRangeMode(range))

  return (
    <ModeFilterPopover
      label={filterKey.key}
      icon={FilterIcon}
      triggerPrefix={<code>{filterKey.key}</code>}
      heading={<code>{filterKey.key}</code>}
      value={propertyFilterConditionSummary(condition)}
      active={condition !== undefined}
      className="max-w-52"
      panelClassName="max-w-72"
      openOnMount={openOnMount}
      headingAction={
        filterKey.kind === 'number' ? (
          <button
            type="button"
            onClick={() => setRangeMode(rangeMode === 'slider' ? 'numbers' : 'slider')}
            title={rangeMode === 'slider' ? 'Genaue Zahlen eingeben' : 'Mit dem Regler wählen'}
            className="cursor-pointer rounded px-1 font-normal text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
          >
            {rangeMode === 'slider' ? 'Zahlen' : 'Regler'}
          </button>
        ) : null
      }
    >
      {filterKey.kind === 'enum' ? (
        <PropertyFilterValues
          values={filterKey.values.map((value) => ({ value }))}
          selected={conditionValues(condition)}
          onChange={(values) => onChange(valuesCondition(values))}
        />
      ) : (
        <PropertyFilterRange
          label={filterKey.key}
          bounds={filterKey.range}
          value={range}
          onChange={(next) => onChange(rangeCondition(next))}
          mode={rangeMode}
        />
      )}
      <div className="mt-1 border-t border-gray-200 pt-1">
        <button
          type="button"
          onClick={onRemove}
          className="flex w-full cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-left text-xs text-gray-500 hover:bg-gray-50 hover:text-gray-900"
        >
          <TrashIcon className="size-3.5" aria-hidden="true" />
          Filter löschen
        </button>
      </div>
    </ModeFilterPopover>
  )
}

/** Whether the filter of a key can show a condition: values for `enum`, a range for `number`. */
const fitsKind = (
  filterKey: ReviewPropertyFilterKey,
  condition: PropertyFilterCondition | undefined,
) => {
  if (condition === undefined) return true
  const isValues = typeof condition === 'string' || Array.isArray(condition)
  return filterKey.kind === 'enum' ? isValues : !isValues && !('q' in condition)
}

type Props = {
  listId: number
  filterKeys: ReviewPropertyFilterKey[]
  conditions: PropertyFilterConditions | undefined
  onChange: (conditions: PropertyFilterConditions | undefined) => void
}

/**
 * Filters on the entry properties, hidden until added with "+ Filter" (`useShownPropertyFilterKeys`).
 * Mount with `key={listId}`.
 */
export const ReviewPropertyFilters = ({ listId, filterKeys, conditions, onChange }: Props) => {
  const { shownKeys, add, remember, remove } = useShownPropertyFilterKeys(
    `tilda-review-list-filter-keys-${listId}`,
    conditions,
  )
  // The filter added last opens right away, so the user can set it without looking for it.
  const [addedLast, setAddedLast] = useState<string>()
  const shown = filterKeys.filter(
    (filterKey) => shownKeys.has(filterKey.key) && fitsKind(filterKey, conditions?.[filterKey.key]),
  )
  const addable = filterKeys.filter((filterKey) => !shownKeys.has(filterKey.key))
  // Conditions on a key this list does not offer, or of another kind (stale link, data changed):
  // still filtering, so they stay visible and removable.
  const orphanKeys = Object.keys(conditions ?? {}).filter(
    (key) => !shown.some((filterKey) => filterKey.key === key),
  )

  const setCondition = (key: string, condition: PropertyFilterCondition | undefined) => {
    const { [key]: _previous, ...rest } = conditions ?? {}
    onChange(condition === undefined ? rest : { ...rest, [key]: condition })
    if (condition !== undefined) remember(key)
  }

  const removeFilter = (key: string) => {
    setCondition(key, undefined)
    remove(key)
  }

  return (
    <>
      {shown.map((filterKey) => (
        <ReviewPropertyFilter
          key={filterKey.key}
          filterKey={filterKey}
          openOnMount={filterKey.key === addedLast}
          condition={conditions?.[filterKey.key]}
          onChange={(condition) => setCondition(filterKey.key, condition)}
          onRemove={() => removeFilter(filterKey.key)}
        />
      ))}
      {orphanKeys.map((key) => {
        const label = `${key}: ${propertyFilterConditionSummary(conditions?.[key])}`
        return (
          <button
            key={key}
            type="button"
            onClick={() => removeFilter(key)}
            aria-label={`Filter ${label} löschen`}
            title={`${label} – löschen`}
            className={twJoin(
              modePanelFilterControlClassName,
              'max-w-52 min-w-0 gap-1 border-gray-500 px-1.5',
            )}
          >
            <FilterIcon className="size-3.5 shrink-0 text-gray-500" aria-hidden="true" />
            <span className="truncate">
              <code>{key}</code>: {propertyFilterConditionSummary(conditions?.[key])}
            </span>
            <XMarkIcon className="size-3.5 shrink-0" aria-hidden="true" />
          </button>
        )
      })}
      {addable.length > 0 ? (
        <Menu as="div" className="shrink-0">
          <MenuButton
            aria-label="Filter hinzufügen"
            title="Filter für eine Eigenschaft der Einträge hinzufügen"
            className={twJoin(modePanelFilterControlClassName, 'gap-0.5 px-1.5')}
          >
            <PlusIcon className="size-3.5" aria-hidden="true" />
            Filter
          </MenuButton>
          <MenuItems
            anchor="bottom start"
            modal={false}
            className={twJoin(
              'z-40 max-h-72 min-w-44 overflow-auto pb-1 [--anchor-gap:4px]',
              mapOverlayMenuClassName,
            )}
          >
            <div className={modeFilterMenuHeadingClassName}>
              <FilterIcon className="size-3.5 shrink-0" aria-hidden="true" />
              Filter hinzufügen
            </div>
            {addable.map((filterKey) => (
              <MenuItem key={filterKey.key}>
                <button
                  type="button"
                  onClick={() => {
                    add(filterKey.key)
                    setAddedLast(filterKey.key)
                  }}
                  className="flex w-full cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5 text-left text-xs text-gray-700 data-focus:bg-yellow-50"
                >
                  <code>{filterKey.key}</code>
                  <span className="text-[11px] text-gray-400">
                    {filterKey.kind === 'enum' ? `${filterKey.values.length} Werte` : 'Zahl'}
                  </span>
                </button>
              </MenuItem>
            ))}
          </MenuItems>
        </Menu>
      ) : null}
    </>
  )
}
