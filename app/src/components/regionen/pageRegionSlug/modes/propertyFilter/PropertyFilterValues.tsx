import { twJoin } from 'tailwind-merge'
import { modeFilterCheckboxClassName, modeFilterCheckboxRowClassName } from '../modePanel.const'
import { propertyFilterMissingLabel, toggleValue } from './propertyFilterCondition'

type Props = {
  /** The values to choose from; `''` is the missing value. */
  values: { value: string; label?: string }[]
  /** The checked values; none means all. */
  selected: string[]
  onChange: (selected: string[]) => void
}

/**
 * Checkboxes for the values of a property, plus "Alle" to clear the choice. A value without a label
 * is shown as it is in the data, as `<code>` (like untranslated values in the inspector). A checked
 * value that is not offered (old link, changed data) is listed too, so it can be unchecked.
 */
export const PropertyFilterValues = ({ values, selected, onChange }: Props) => (
  <>
    {[
      ...values,
      ...selected
        .filter((value) => !values.some((entry) => entry.value === value))
        .map((value) => ({ value, label: undefined })),
    ].map(({ value, label }) => {
      const text = label ?? (value === '' ? propertyFilterMissingLabel : value)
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
            className={twJoin('min-w-0 truncate', value === '' && 'text-gray-500')}
          >
            {label === undefined && value !== '' ? <code>{text}</code> : text}
          </span>
        </label>
      )
    })}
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
