import { FunnelIcon } from '@heroicons/react/24/outline'
import { twMerge } from 'tailwind-merge'
import { modeFilterCheckboxClassName, modePanelFilterControlClassName } from '../modePanel.const'
import type { useCalculatorMapFilter } from './useCalculatorMapFilter'

type Props = Pick<ReturnType<typeof useCalculatorMapFilter>, 'enabled' | 'setEnabled' | 'skipped'>

/**
 * The switch of the filter line that takes the map filter into the sums. Only shown while the map
 * filter narrows a table of the dataset. Says which conditions the sums cannot take.
 */
export const CalculatorMapFilterToggle = ({ enabled, setEnabled, skipped }: Props) => (
  <div className="flex flex-col items-start gap-1">
    <label
      title="Die Summen und die Karte zeigen nur, was der Kartenfilter übrig lässt."
      className={twMerge(
        modePanelFilterControlClassName,
        'cursor-pointer gap-2 px-2 has-focus-visible:ring-2 has-focus-visible:ring-brand',
      )}
    >
      <input
        type="checkbox"
        checked={enabled}
        onChange={(event) => setEnabled(event.target.checked)}
        className={twMerge(
          modeFilterCheckboxClassName,
          'size-3.5 focus:ring-0 focus:ring-offset-0 focus:outline-none',
        )}
      />
      <FunnelIcon className="size-3.5 text-gray-500" aria-hidden="true" />
      Kartenfilter berücksichtigen
    </label>
    {enabled && skipped.length > 0 ? (
      <p className="text-xs text-gray-600">
        Nicht in den Summen, nur auf der Karte: {skipped.join(', ')}. Summieren filtert nur nach den
        Werten der Merkmale, die es aufschlüsselt.
      </p>
    ) : null}
  </div>
)
