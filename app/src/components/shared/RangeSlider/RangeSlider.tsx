import { useState } from 'react'
import { twJoin } from 'tailwind-merge'

type Props = {
  /** The ends of the track and the step of the handles. */
  min: number
  max: number
  step: number
  /** The selected range. `undefined` at an end means "no limit" there: the handle sits at that end of the track. */
  value: { min?: number; max?: number }
  /** Called when a handle is released (pointer up, key up, blur) — not on every move. An end at the track end is reported as `undefined`. */
  onCommit: (value: { min?: number; max?: number }) => void
  /** Formats a number for the labels below the track, e.g. (n) => `${n} m`. */
  formatValue?: (value: number) => string
  /** Accessible name of the group, e.g. the tag label. */
  label: string
  disabled?: boolean
}

type Range = { min: number; max: number }

/** The handles while they are moved, and the committed range they were moved from. */
type Draft = Range & { base: string }

const decimalPlaces = (n: number) => {
  const [mantissa = '', exponent = '0'] = String(n).split('e')
  const fractionDigits = mantissa.split('.')[1]?.length ?? 0
  return Math.max(0, fractionDigits - Number(exponent))
}

const inputClasses =
  'absolute inset-0 m-0 h-full w-full appearance-none bg-transparent pointer-events-none focus-visible:outline-none ' +
  '[&::-webkit-slider-runnable-track]:h-4 [&::-webkit-slider-runnable-track]:bg-transparent ' +
  '[&::-moz-range-track]:h-4 [&::-moz-range-track]:bg-transparent ' +
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-gray-400 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow ' +
  '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-gray-400 [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow ' +
  '[&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-yellow-500 ' +
  '[&:focus-visible::-moz-range-thumb]:ring-2 [&:focus-visible::-moz-range-thumb]:ring-yellow-500'

export const RangeSlider = ({
  min,
  max,
  step,
  value,
  onCommit,
  formatValue = String,
  label,
  disabled = false,
}: Props) => {
  const decimals = decimalPlaces(step)
  const round = (n: number) => Number(n.toFixed(decimals))

  const trackMin = round(min)
  const trackMax = round(max)
  const committedLower = round(value.min ?? min)
  const committedUpper = round(value.max ?? max)

  // The draft stays after the release until the committed range changes, so the handles do not
  // jump back while the new value is on its way. A draft of an older committed range is ignored.
  const base = `${committedLower}:${committedUpper}`
  const [storedDraft, setDraft] = useState<Draft | null>(null)
  const draft = storedDraft?.base === base ? storedDraft : null
  const lower = draft?.min ?? committedLower
  const upper = draft?.max ?? committedUpper

  const handleLowerChange = (raw: string) => {
    const next = Math.min(round(Number(raw)), upper)
    setDraft({ min: next, max: upper, base })
  }

  const handleUpperChange = (raw: string) => {
    const next = Math.max(round(Number(raw)), lower)
    setDraft({ min: lower, max: next, base })
  }

  const commit = () => {
    if (draft === null) return
    if (draft.min === committedLower && draft.max === committedUpper) {
      setDraft(null)
      return
    }
    onCommit({
      min: draft.min <= trackMin ? undefined : draft.min,
      max: draft.max >= trackMax ? undefined : draft.max,
    })
  }

  const toPercent = (n: number) =>
    trackMax > trackMin ? ((n - trackMin) / (trackMax - trackMin)) * 100 : 0

  // The lower input sits above the upper one in the upper half of the track,
  // so coinciding handles can still be dragged apart.
  const lowerOnTop = lower >= (trackMin + trackMax) / 2

  const lowerLabel = lower <= trackMin ? `ab ${formatValue(trackMin)}` : formatValue(lower)
  const upperLabel = upper >= trackMax ? `${formatValue(trackMax)} und mehr` : formatValue(upper)

  return (
    <div
      role="group"
      aria-label={label}
      className={twJoin('flex flex-col gap-1.5', disabled && 'opacity-50')}
    >
      <div className="relative h-4">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gray-300" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-yellow-500"
          style={{
            left: `${toPercent(lower)}%`,
            width: `${toPercent(upper) - toPercent(lower)}%`,
          }}
        />
        <input
          type="range"
          aria-label={`${label}: von`}
          min={trackMin}
          max={trackMax}
          step={step}
          value={lower}
          disabled={disabled}
          onChange={(event) => handleLowerChange(event.target.value)}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          className={twJoin(inputClasses, lowerOnTop ? 'z-20' : 'z-10')}
        />
        <input
          type="range"
          aria-label={`${label}: bis`}
          min={trackMin}
          max={trackMax}
          step={step}
          value={upper}
          disabled={disabled}
          onChange={(event) => handleUpperChange(event.target.value)}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          className={twJoin(inputClasses, 'z-10')}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-600">
        <span>{lowerLabel}</span>
        <span>{upperLabel}</span>
      </div>
    </div>
  )
}
