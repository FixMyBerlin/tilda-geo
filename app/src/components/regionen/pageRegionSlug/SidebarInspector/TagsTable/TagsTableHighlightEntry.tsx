import { ArrowTopRightOnSquareIcon, MapIcon } from '@heroicons/react/16/solid'
import type React from 'react'
import type { useInspectorHighlightHover } from '../../inspectorHighlight/useInspectorHighlight'

type Props = {
  /** From `useInspectorHighlightHover()` */
  hoverProps: ReturnType<ReturnType<typeof useInspectorHighlightHover>>
  /** Optional link to the element in OpenStreetMap, shown as a small icon after the entry */
  osmHref?: string
  children: React.ReactNode
}

/**
 * An inspector value that highlights features on the map while hovered. It is not a link: a quiet
 * map icon and `cursor-help` say "hover", the OSM link sits apart as its own icon.
 */
export const TagsTableHighlightEntry = ({ hoverProps, osmHref, children }: Props) => (
  <span className="flex items-start gap-1">
    <span
      {...hoverProps}
      // Focusable so the highlight also works with the keyboard
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      title="Hebt das Element auf der Karte hervor, wenn es dort sichtbar ist"
      className="group/entry -mx-0.5 inline-flex min-w-0 cursor-help items-start gap-1 rounded-sm px-0.5 py-0.5 hover:bg-gray-100 hover:text-gray-900 focus-visible:bg-gray-100 focus-visible:text-gray-900 focus-visible:outline-none"
    >
      <MapIcon
        aria-hidden
        className="mt-px size-3.5 shrink-0 text-gray-300 group-hover/entry:text-gray-600 group-focus-visible/entry:text-gray-600"
      />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </span>
    {osmHref && (
      <a
        href={osmHref}
        target="_blank"
        rel="noopener noreferrer"
        title="In OpenStreetMap öffnen"
        aria-label="In OpenStreetMap öffnen"
        className="mt-px shrink-0 py-0.5 text-gray-300 hover:text-gray-700"
      >
        <ArrowTopRightOnSquareIcon aria-hidden className="size-3.5" />
      </a>
    )}
  </span>
)
