import type { SVGProps } from 'react'

type Props = Omit<SVGProps<SVGSVGElement>, 'viewBox' | 'fill'>

/**
 * A magnifying glass with an "i": what the map shows depends on the zoom. Only a hint, it does not
 * zoom itself; `MagnifyingGlassPlusIcon` is for buttons that do. Wrap it in `Tooltip` for a text.
 */
export const ZoomInfoIcon = (props: Props) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      {...props}
    >
      <circle cx="8.5" cy="8.5" r="6.5" />
      <path d="m13.25 13.25 4.5 4.5M8.5 8.25v3" />
      <circle cx="8.5" cy="5.5" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}
