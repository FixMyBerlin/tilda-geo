import type { SVGProps } from 'react'
import { useId } from 'react'

type Props = Omit<SVGProps<SVGSVGElement>, 'viewBox' | 'fill'> & {
  /** Browser tooltip and accessible name, as on the Heroicons. Without it, pass `aria-hidden`. */
  title?: string
}

/**
 * A magnifying glass with an "i": what the map shows depends on the zoom. Only a hint, it does not
 * zoom itself; `MagnifyingGlassPlusIcon` is for buttons that do.
 */
export const ZoomInfoIcon = ({ title, ...props }: Props) => {
  const titleId = useId()
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      role={title ? 'img' : undefined}
      aria-labelledby={title ? titleId : undefined}
      {...props}
    >
      {title ? <title id={titleId}>{title}</title> : null}
      <circle cx="8.5" cy="8.5" r="6.5" />
      <path d="m13.25 13.25 4.5 4.5M8.5 8.25v3" />
      <circle cx="8.5" cy="5.5" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  )
}
