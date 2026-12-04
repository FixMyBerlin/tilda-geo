import { ChatBubbleLeftIcon } from '@heroicons/react/20/solid'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'

type Props = {
  children: ReactNode
  /** Solid fill (QA status). Implies white text; omit for the default gray wash. */
  backgroundColor?: string
} & ComponentPropsWithoutRef<'span'>

/** Capsule chip for mode lists and headers (status, comments, open/closed). */
/** Single line: grows with its text up to the cell width, then truncates text labels with `…` and a tooltip. */
export const ModePanelPill = ({
  children,
  className,
  backgroundColor,
  style,
  title,
  ...props
}: Props) => (
  <span
    title={title ?? (typeof children === 'string' ? children : undefined)}
    className={twMerge(
      'inline-flex max-w-full shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
      backgroundColor ? 'text-white' : 'bg-gray-100 text-gray-700',
      className,
    )}
    style={backgroundColor ? { ...style, backgroundColor } : style}
    {...props}
  >
    {typeof children === 'string' ? <span className="min-w-0 truncate">{children}</span> : children}
  </span>
)

export const ModeCommentsPill = ({ count, className }: { count: number; className?: string }) => {
  const label = `${count} Kommentar${count === 1 ? '' : 'e'}`
  return (
    <ModePanelPill aria-label={label} title={label} className={className}>
      <ChatBubbleLeftIcon className="size-3.5" aria-hidden="true" />
      {count}
    </ModePanelPill>
  )
}
