import { Menu, MenuButton, MenuHeading, MenuItem, MenuItems, MenuSection } from '@headlessui/react'
import { ChevronDownIcon } from '@heroicons/react/16/solid'
import { twJoin, twMerge } from 'tailwind-merge'

export type SplitButtonOption = {
  id: string
  label: string
  /** A plain link that opens in a new tab. Without it the option is a button that runs `onClick`. */
  href?: string
  /** For options without `href`. */
  onClick?: () => void
  title?: string
}

type Props = {
  /** What the button is for. Small line on the button, heading of the menu. */
  label: string
  options: SplitButtonOption[]
  /** The option the button opens. Absent or unknown: the first one. */
  currentId?: string
  /** An option was picked in the menu (also before its link opens). */
  onChoose?: (optionId: string) => void
  /** The option on the small line and the label on the bold one, e.g. "OSM" over "Hinweis zum Weg". */
  optionFirst?: boolean
  className?: string
}

// Tailwind Plus "Button Groups / With dropdown": both halves share one ring, the menu button
// overlaps the main button by a pixel, so the ring is the line between them.
const segmentClassName =
  'relative inline-flex items-center bg-white py-1.5 text-xs font-semibold text-gray-900 no-underline inset-ring-1 inset-ring-gray-300 hover:bg-gray-50 hover:no-underline focus:z-10'

/**
 * A two-line button that opens one option, and a menu with all options of the group. With a
 * single option it is a plain button.
 */
export const SplitButton = ({
  label,
  options,
  currentId,
  onChoose,
  optionFirst = false,
  className,
}: Props) => {
  const current = options.find((option) => option.id === currentId) ?? options[0]
  if (!current) return null
  const hasMenu = options.length > 1

  const mainClassName = twJoin(
    segmentClassName,
    'flex-col items-start px-2.5 text-left leading-tight',
    hasMenu ? 'rounded-l-md' : 'rounded-md',
  )
  const [smallLine, boldLine] = optionFirst ? [current.label, label] : [label, current.label]
  const mainContent = (
    <>
      <span className="text-[11px] font-normal text-gray-500">{smallLine}</span>
      <span>{boldLine}</span>
    </>
  )

  return (
    <div className={twMerge('inline-flex rounded-md shadow-xs', className)}>
      {current.href ? (
        <a
          href={current.href}
          target="_blank"
          rel="noopener noreferrer"
          title={current.title ?? label}
          className={mainClassName}
        >
          {mainContent}
        </a>
      ) : (
        <button
          type="button"
          onClick={current.onClick}
          title={current.title ?? label}
          className={mainClassName}
        >
          {mainContent}
        </button>
      )}
      {hasMenu && (
        <Menu as="div" className="relative -ml-px flex">
          <MenuButton
            className={twJoin(
              segmentClassName,
              'rounded-r-md px-1.5 text-gray-400 data-open:bg-gray-50',
            )}
          >
            <span className="sr-only">{label}: alle Optionen</span>
            <ChevronDownIcon className="size-4" aria-hidden="true" />
          </MenuButton>
          <MenuItems
            anchor="bottom start"
            className="z-40 min-w-44 rounded-md bg-white py-1 text-sm shadow-lg outline-1 outline-black/5 [--anchor-gap:4px]"
          >
            <MenuSection>
              <MenuHeading className="px-3 py-1.5 text-xs font-semibold text-gray-500">
                {label}
              </MenuHeading>
              {options.map((option) => {
                const itemClassName = twJoin(
                  'block w-full px-3 py-2 text-left text-gray-700 no-underline data-focus:bg-gray-100 data-focus:text-gray-900',
                  option.id === current.id && 'font-semibold text-gray-900',
                )
                return option.href ? (
                  <MenuItem
                    key={option.id}
                    as="a"
                    href={option.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onChoose?.(option.id)}
                    // A middle click opens the link too, so it counts as a pick. Not a right
                    // click: that opens the context menu, e.g. to copy the link.
                    onAuxClick={(event) => {
                      if (event.button === 1) onChoose?.(option.id)
                    }}
                    title={option.title}
                    className={itemClassName}
                  >
                    {option.label}
                  </MenuItem>
                ) : (
                  <MenuItem
                    key={option.id}
                    as="button"
                    type="button"
                    onClick={() => {
                      onChoose?.(option.id)
                      option.onClick?.()
                    }}
                    title={option.title}
                    className={itemClassName}
                  >
                    {option.label}
                  </MenuItem>
                )
              })}
            </MenuSection>
          </MenuItems>
        </Menu>
      )}
    </div>
  )
}
