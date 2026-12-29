import { FunnelIcon } from '@heroicons/react/24/outline'
import { twJoin } from 'tailwind-merge'

type Props = { className: string; 'aria-hidden': true }

/**
 * The filter icon, crossed out. The gap along the stroke keeps it readable on the funnel; it has the
 * color of the button (`pausedButtonClassName`).
 */
export const FunnelOffIcon = ({ className, ...props }: Props) => (
  <span className={twJoin('relative', className)} {...props}>
    <FunnelIcon className="size-full" />
    <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" className="absolute inset-0">
      <path
        d="M4 3 21 20"
        strokeWidth={5}
        className="stroke-gray-700 group-hover:stroke-gray-600"
      />
      <path d="M3 3 21 21" stroke="currentColor" strokeWidth={1.75} />
    </svg>
  </span>
)
