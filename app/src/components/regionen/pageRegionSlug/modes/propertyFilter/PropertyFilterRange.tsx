import { RangeSlider } from '@/components/shared/RangeSlider/RangeSlider'
import {
  formatPropertyFilterNumber,
  type PropertyFilterRange as Range,
} from './propertyFilterCondition'

export type PropertyFilterRangeMode = 'slider' | 'numbers'

type Props = {
  label: string
  /** The ends of the values: the track of the slider, the placeholders of the inputs. */
  bounds: { min: number; max: number }
  value: Range
  onChange: (range: Range) => void
  /** `slider`: whole numbers, `numbers`: inputs that take any precision. */
  mode: PropertyFilterRangeMode
}

const parseNumberInput = (raw: string) => {
  if (raw.trim() === '') return undefined
  const number = Number(raw)
  return Number.isFinite(number) ? number : undefined
}

/** A range on a number property; an open end (`undefined`) means no limit. */
export const PropertyFilterRange = ({ label, bounds, value, onChange, mode }: Props) =>
  mode === 'slider' ? (
    <div className="px-1 pt-2 pb-1">
      <RangeSlider
        label={label}
        min={Math.floor(bounds.min)}
        max={Math.ceil(bounds.max)}
        step={1}
        value={value}
        onCommit={onChange}
        formatValue={formatPropertyFilterNumber}
      />
    </div>
  ) : (
    <div className="flex items-end gap-2 px-1 py-1 text-xs text-gray-600">
      {(['min', 'max'] as const).map((end) => (
        <label key={end} className="flex min-w-0 flex-1 flex-col gap-0.5">
          {end === 'min' ? 'von' : 'bis'}
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={value[end] ?? ''}
            placeholder={formatPropertyFilterNumber(bounds[end])}
            onChange={(event) =>
              onChange({ ...value, [end]: parseNumberInput(event.target.value) })
            }
            className="w-24 rounded border-gray-300 px-1.5 py-1 text-xs"
          />
        </label>
      ))}
    </div>
  )

/** Whole-number ranges start as a slider; a range with decimals needs the inputs. */
export const initialPropertyFilterRangeMode = (value: Range): PropertyFilterRangeMode =>
  [value.min, value.max].every((end) => end === undefined || Number.isInteger(end))
    ? 'slider'
    : 'numbers'
