import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import { type ComponentType, type ReactNode, type SVGProps, useEffect, useRef } from 'react'
import { twJoin, twMerge } from 'tailwind-merge'
import { SmallSpinner } from '@/components/shared/Spinner/SmallSpinner'
import { Tooltip } from '@/components/shared/Tooltip/Tooltip'
import { mapOverlayMenuClassName } from '../mapOverlayChrome.const'
import { modeFilterMenuHeadingClassName, modePanelFilterControlClassName } from './modePanel.const'

const MENU_CLOSE_DELAY_MS = 150

type Props = {
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** The current choice in the closed state, e.g. `Alle` or `2 ausgewählt`. */
  value: string
  /** Shown before the value (`{prefix}: {value}`), for a filter whose values do not say what they are about. */
  triggerPrefix?: ReactNode
  /** The heading of the open panel, when it differs from `label` (e.g. a raw key as `<code>`). */
  heading?: ReactNode
  /** A darker border while the filter narrows the list. */
  active?: boolean
  /** Before the chevron, e.g. a hint on the current choice; `tooltip` has its text. */
  statusIcon?: ReactNode
  /** A spinner instead of the chevron. */
  loading?: boolean
  /** Width of the closed control. */
  className?: string
  /** Look of the closed control, merged over the one of the mode filter row (e.g. a map button). */
  triggerClassName?: string
  /** Shown at once on the closed control, instead of the browser tooltip `{label}: {value}`. */
  tooltip?: string
  panelClassName?: string
  /**
   * Open once when mounted, e.g. a filter the user just added. Headless UI has no prop for an open
   * Popover, so the button is clicked once a menu that was just used has closed and returned its
   * focus (that focus change would close the Popover again).
   */
  openOnMount?: boolean
  onOpenedOnMount?: () => void
  /** The icon in front of the heading of the open panel too. */
  headingIcon?: boolean
  /** A small control at the end of the heading, e.g. a mode toggle. */
  headingAction?: ReactNode
  children: ReactNode
}

/**
 * Compact filter control of the mode filter row whose content is more than a list of options
 * (checkboxes, inputs). Closed: `{icon} {value}`, truncated. Open: the same icon and `{label}` as a
 * heading. A Popover, not a Menu: a Menu closes on Tab, so keyboard users could not reach the
 * checkboxes. For a single choice use `ModeFilterSelect`.
 */
export const ModeFilterPopover = ({
  label,
  icon: Icon,
  value,
  triggerPrefix,
  heading,
  active = false,
  statusIcon,
  loading = false,
  className,
  triggerClassName,
  tooltip,
  panelClassName,
  headingAction,
  headingIcon = true,
  openOnMount = false,
  onOpenedOnMount,
  children,
}: Props) => {
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Once only: a second click would close the panel again.
  const openedOnMountRef = useRef(false)
  useEffect(
    function openOnMountAfterMenuClosed() {
      if (!openOnMount || openedOnMountRef.current) return
      const timeout = setTimeout(() => {
        openedOnMountRef.current = true
        buttonRef.current?.click()
        onOpenedOnMount?.()
      }, MENU_CLOSE_DELAY_MS)
      return () => clearTimeout(timeout)
    },
    [openOnMount, onOpenedOnMount],
  )

  const button = (
    <PopoverButton
      ref={buttonRef}
      aria-label={`${label}: ${value}`}
      aria-description={tooltip}
      title={tooltip ? undefined : `${label}: ${value}`}
      className={twMerge(
        modePanelFilterControlClassName,
        'w-full justify-between gap-1 px-1.5',
        active && 'border-gray-500',
        triggerClassName,
      )}
    >
      <span className="flex min-w-0 items-center gap-1">
        <Icon className="size-3.5 shrink-0 text-gray-500" aria-hidden="true" />
        <span className="truncate">
          {triggerPrefix ? <span className="text-gray-500">{triggerPrefix}: </span> : null}
          {value}
        </span>
      </span>
      {statusIcon}
      {loading ? (
        <SmallSpinner />
      ) : (
        <ChevronDownIcon className="size-3.5 shrink-0" aria-hidden="true" />
      )}
    </PopoverButton>
  )

  return (
    <Popover className={twMerge('max-w-28 min-w-0', className)}>
      {({ open }) => (
        <>
          {tooltip ? (
            <Tooltip text={tooltip} placement="bottom" disabled={open}>
              {button}
            </Tooltip>
          ) : (
            button
          )}
          <PopoverPanel
            anchor="bottom start"
            focus
            className={twMerge(
              'z-40 max-h-96 min-w-56 space-y-0.5 overflow-auto px-2 pb-2 [--anchor-gap:4px]',
              mapOverlayMenuClassName,
              panelClassName,
            )}
          >
            <div className={twJoin(modeFilterMenuHeadingClassName, '-mx-2')}>
              {headingIcon ? <Icon className="size-3.5 shrink-0" aria-hidden="true" /> : null}
              {/* The button already names the filter; a second name would be read twice. */}
              <span className="min-w-0 flex-1 truncate" aria-hidden="true">
                {heading ?? label}
              </span>
              {headingAction}
            </div>
            {children}
          </PopoverPanel>
        </>
      )}
    </Popover>
  )
}
