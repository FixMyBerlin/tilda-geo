import { useState } from 'react'
import { twJoin } from 'tailwind-merge'
import { modeFilterCheckboxClassName, modeFilterCheckboxRowClassName } from '../modePanel.const'
import { propertyFilterMissingLabel, toggleValue } from './propertyFilterCondition'

type Props = {
  /** The values to choose from; `''` is the missing value. */
  values: { value: string; label?: string }[]
  /** The checked values; none means all. */
  selected: string[]
  onChange: (selected: string[]) => void
  /**
   * How many features have a value, when known; a value missing here has no count. A value with
   * 0 is greyed (it stays clickable: the count is of the map view, a link may want it anyway).
   */
  counts?: Record<string, number>
  /** Rows shown before "Alle … anzeigen"; checked rows always show. Default: all. */
  collapseAfter?: number
}

/**
 * Checkboxes for the values of a property, plus "Alle" to clear the choice. A value without a label
 * is shown as it is in the data, as `<code>` (like untranslated values in the inspector). A checked
 * value that is not offered (old link, changed data) is listed too, so it can be unchecked.
 */
export const PropertyFilterValues = ({
  values,
  selected,
  onChange,
  counts,
  collapseAfter,
}: Props) => {
  const [expanded, setExpanded] = useState(false)
  const rows = [
    ...values,
    ...selected
      .filter((value) => !values.some((entry) => entry.value === value))
      .map((value) => ({ value, label: undefined })),
  ]
  const collapsible = collapseAfter !== undefined && rows.length > collapseAfter
  const shownRows =
    collapsible && !expanded
      ? rows.filter((row, index) => index < collapseAfter || selected.includes(row.value))
      : rows

  return (
    <>
      {shownRows.map(({ value, label }) => {
        const text = label ?? (value === '' ? propertyFilterMissingLabel : value)
        const count = counts?.[value]
        const empty = count === 0 && !selected.includes(value)
        return (
          <label key={value} className={modeFilterCheckboxRowClassName}>
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={() => onChange(toggleValue(selected, value))}
              className={modeFilterCheckboxClassName}
            />
            <span
              title={text}
              className={twJoin(
                'min-w-0 flex-1 truncate',
                (value === '' || empty) && 'text-gray-500',
              )}
            >
              {label === undefined && value !== '' ? <code>{text}</code> : text}
            </span>
            {count !== undefined ? (
              <span className="shrink-0 text-[11px] text-gray-500 tabular-nums">
                {count.toLocaleString('de-DE')}
              </span>
            ) : null}
          </label>
        )
      })}
      {collapsible ? (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="block cursor-pointer px-1 pt-0.5 pb-2.5 text-left text-xs leading-4 text-gray-500 underline underline-offset-2 hover:text-gray-900"
        >
          {expanded ? 'Weniger anzeigen' : `Alle ${rows.length} anzeigen`}
        </button>
      ) : null}
      <label className={modeFilterCheckboxRowClassName}>
        <input
          type="checkbox"
          checked={selected.length === 0}
          onChange={() => onChange([])}
          className={modeFilterCheckboxClassName}
        />
        <span>Alle</span>
      </label>
    </>
  )
}
