import type { ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'
import {
  modePanelListItemActiveClassName,
  modePanelListItemBorderClassName,
  modePanelListItemHoverClassName,
  modePanelListItemHoveredClassName,
} from './modePanel.const'
import { useModeListRow } from './useModeListRow'

type Props = {
  /** Prefixed by mode so ids never collide, e.g. `note-123`. */
  id: string
  /** `[lng, lat]` for the list-hover map marker (viewport + this point only). */
  coordinates: [number, number]
  /** True when this row is the selected map feature (`f` / mode selection params). */
  active?: boolean
  onClick: () => void
  children: ReactNode
  /** Controls right of the row button, on the same line, so they are not nested inside it. */
  actions?: ReactNode
  /** Extra classes on the `<li>` (e.g. comment-style separators). */
  className?: string
  /** Extra classes on the row button (padding). Merged with the default padding. */
  buttonClassName?: string
}

/**
 * One row in a mode page's item list. Hovering the row highlights the item on the map (via the
 * list store). Hovering the matching map feature highlights this row without writing coordinates,
 * so the centroid ring does not appear. When it becomes active it scrolls into view. The clickable
 * summary is a button; interactive `actions` render outside it so nested interactive elements stay
 * valid.
 */
export const ModeListItem = ({
  id,
  coordinates,
  active = false,
  onClick,
  children,
  actions,
  className,
  buttonClassName,
}: Props) => {
  const hasActions = actions != null
  const { ref, hoveredFromMap, onActivate, hoverHandlers } = useModeListRow<HTMLLIElement>(
    id,
    coordinates,
    active,
    onClick,
  )

  return (
    <li
      ref={ref}
      className={twMerge(
        'list-none',
        hasActions && 'flex items-center',
        modePanelListItemBorderClassName,
        // Row-level so the hover fill also covers `actions`.
        active
          ? modePanelListItemActiveClassName
          : hoveredFromMap
            ? modePanelListItemHoveredClassName
            : modePanelListItemHoverClassName,
        className,
      )}
      onMouseEnter={hoverHandlers.onMouseEnter}
      onMouseLeave={hoverHandlers.onMouseLeave}
    >
      <button
        type="button"
        onClick={onActivate}
        onFocus={hoverHandlers.onFocus}
        onBlur={hoverHandlers.onBlur}
        className={twMerge(
          'block w-full cursor-pointer px-4 py-2.5 text-left text-sm select-none',
          hasActions && 'min-w-0 flex-1',
          buttonClassName,
        )}
        aria-current={active ? 'true' : undefined}
      >
        {children}
      </button>
      {hasActions && <div className="flex shrink-0 items-center pr-4">{actions}</div>}
    </li>
  )
}
