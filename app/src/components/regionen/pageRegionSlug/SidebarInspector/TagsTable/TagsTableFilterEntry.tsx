import { ArrowTopRightOnSquareIcon, FunnelIcon } from '@heroicons/react/16/solid'
import type React from 'react'
import type { MapFilterPatch } from '../../mapFilter/mapFilterPatch'
import { useMapFilterPatch } from '../../mapFilter/useMapFilterPatch'

type Props = {
  /** What the entry filters the map by; empty when none of its tables is on the map. */
  patch: MapFilterPatch
  /** Optional link to the element in OpenStreetMap, shown as a small icon after the entry */
  osmHref?: string
  children: React.ReactNode
}

/**
 * An inspector value that filters the map: hovering it shows on the map only what it stands for,
 * a click keeps that as a filter (chip and link). The OSM link sits apart as its own icon.
 */
export const TagsTableFilterEntry = ({ patch, osmHref, children }: Props) => {
  const { isSet, toggle, previewProps } = useMapFilterPatch(patch)
  const onMap = Object.keys(patch).length > 0
  return (
    <span className="flex items-start gap-1">
      <button
        type="button"
        {...(onMap && previewProps)}
        onClick={toggle}
        disabled={!onMap}
        aria-pressed={isSet}
        title={
          onMap
            ? 'Beim Überfahren zeigt die Karte nur, wofür der Eintrag steht; ein Klick filtert die Karte danach'
            : 'Die Karte zeigt gerade keine Daten, die danach gefiltert werden können'
        }
        className="group/entry -mx-0.5 inline-flex min-w-0 cursor-pointer items-start gap-1 rounded-sm px-0.5 py-0.5 text-left hover:bg-gray-100 hover:text-gray-900 focus-visible:bg-gray-100 focus-visible:text-gray-900 focus-visible:outline-none disabled:cursor-default disabled:hover:bg-transparent aria-pressed:bg-yellow-100 aria-pressed:text-gray-900"
      >
        <FunnelIcon
          aria-hidden
          className="mt-px size-3.5 shrink-0 text-gray-300 group-hover/entry:text-gray-600 group-disabled/entry:text-gray-200 group-aria-pressed/entry:text-yellow-600"
        />
        <span className="min-w-0 wrap-anywhere">{children}</span>
      </button>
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
}
