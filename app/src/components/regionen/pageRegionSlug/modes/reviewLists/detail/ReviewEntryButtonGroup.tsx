import { twMerge } from 'tailwind-merge'
import { buttonStyles, buttonStylesOnYellow } from '@/components/shared/links/styles'

type Props<T extends string> = {
  /** Accessible name of the group. */
  label: string
  options: readonly (readonly [T, string])[]
  /** null: no button is pressed. */
  value: T | null
  onSelect: (value: T) => void
  disabled?: boolean
}

/** Joined toggle buttons of the Prüfeintrag panel (status, Prüfkriterien); the pressed one is yellow. */
export function ReviewEntryButtonGroup<T extends string>({
  label,
  options,
  value,
  onSelect,
  disabled = false,
}: Props<T>) {
  return (
    <div
      className="isolate inline-flex max-w-full rounded-md shadow-sm"
      role="group"
      aria-label={label}
    >
      {options.map(([option, optionLabel]) => (
        <button
          key={option}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(option)}
          className={twMerge(
            value === option ? buttonStylesOnYellow : buttonStyles,
            '-ml-px min-w-0 rounded-none shadow-none first:ml-0 first:rounded-l-md last:rounded-r-md focus:z-10',
          )}
          aria-pressed={value === option}
          // Labels can be long (status labels are set per list): cut, full text on hover.
          title={optionLabel}
        >
          <span className="min-w-0 truncate whitespace-nowrap">{optionLabel}</span>
        </button>
      ))}
    </div>
  )
}
