import { MapIcon } from '@heroicons/react/20/solid'
import { useId, useState } from 'react'
import { twJoin } from 'tailwind-merge'
import { inheritLinkStyles } from '@/components/shared/links/styles'
import type { NoteMapView } from '@/server/notes/noteMapView'
import { NoteMapViewDetails } from './NoteMapViewDetails'
import { useNoteMapViewComparison } from './useNoteMapViewComparison'
import { useNoteMapViewTakeover } from './useNoteMapViewTakeover'

type Props = { mapView: NoteMapView }

/**
 * Compares the map view of a note with the current one. For the `meta` slot of the byline: the link
 * continues the line (»vor 2 Stunden aber mit einer anderen Kartenansicht«), the box it opens wraps
 * below it.
 */
export const NoteMapViewDisclosure = ({ mapView }: Props) => {
  const detailsId = useId()
  const { catalog, isLoading, rows } = useNoteMapViewComparison(mapView)
  const { takeOverRow, takeOverAll, isOnTakenOverView, restore } = useNoteMapViewTakeover(catalog)
  // Starts open on a view taken over from another note, so the way back is in sight.
  const [open, setOpen] = useState(isOnTakenOverView)

  if (isLoading) return null

  const differs = rows.missing.length + rows.different.length + rows.unavailable.length > 0
  const hasExtra = rows.extra.length > 0
  const label = differs
    ? 'aber mit einer anderen Kartenansicht'
    : hasExtra
      ? 'aber mit weniger Daten auf der Karte'
      : 'mit derselben Kartenansicht'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        className={twJoin(
          // The negative margin keeps the text in place when the pressed look appears around it.
          '-mx-1 inline-flex cursor-pointer items-baseline gap-1 rounded px-1 text-left text-sm focus:outline-none focus-visible:ring focus-visible:ring-gray-500',
          open
            ? 'bg-white/60 text-gray-900 shadow-inner ring-1 ring-gray-950/15'
            : 'text-gray-500 hover:text-gray-950',
        )}
      >
        <span className={open ? undefined : inheritLinkStyles}>{label}</span>
        <MapIcon className="size-4 shrink-0 self-center" aria-hidden />
      </button>
      {open && (
        <NoteMapViewDetails
          id={detailsId}
          rows={rows}
          onTakeOverRow={(row) => takeOverRow(mapView, row)}
          onTakeOverAll={() => takeOverAll(mapView)}
          onRestore={isOnTakenOverView ? restore : undefined}
        />
      )}
    </>
  )
}
