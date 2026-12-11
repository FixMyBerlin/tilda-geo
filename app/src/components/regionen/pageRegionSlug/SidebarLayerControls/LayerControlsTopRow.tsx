import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { twJoin } from 'tailwind-merge'
import { MapFilterAddButton } from '../mapFilter/MapFilterAddButton'
import { MapFilterChips } from '../mapFilter/MapFilterChips'
import { mapOverlayLeftOfTopRightControlsClassName } from '../mapOverlayChrome.const'

type Props = {
  /** The button that opens or closes the categories. */
  children: ReactNode
  /** Where the row starts: at the map edge, or right of the open panel. */
  className: string
}

/**
 * The row at the top left of the map: the button of the categories, then the map filter, which
 * belongs to the data like the categories do. Its chips wrap before the search on the right.
 * The row spans the map up to the search, so only its buttons take clicks: the mode toolbar at
 * the map center and the map itself stay usable below it.
 */
export const LayerControlsTopRow = ({ children, className }: Props) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: 0.08 } }}
    transition={{ duration: 0.15 }}
    className={twJoin(
      'pointer-events-none absolute top-(--map-overlay-inset) z-30 flex items-start gap-2 *:pointer-events-auto *:shrink-0',
      className,
      mapOverlayLeftOfTopRightControlsClassName,
    )}
  >
    {children}
    <MapFilterAddButton />
    <MapFilterChips className="min-w-0 shrink!" />
  </motion.div>
)
