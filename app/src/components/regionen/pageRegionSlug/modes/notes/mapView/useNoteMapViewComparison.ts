import { defaultBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/backgroundParam.const'
import type { NoteMapView } from '@/server/notes/noteMapView'
import { compareNoteMapView, type NoteMapViewRow } from './compareNoteMapView'
import { useCurrentNoteMapView } from './useCurrentNoteMapView'
import { useNoteMapViewCatalog } from './useNoteMapViewCatalog'

/** The view of the note against the current one, rows by status. */
export const useNoteMapViewComparison = (mapView: NoteMapView) => {
  const mine = useCurrentNoteMapView()
  const { catalog, isLoading } = useNoteMapViewCatalog()

  const allRows = compareNoteMapView(mapView, mine, catalog)
  const withStatus = (status: NoteMapViewRow['status']) =>
    allRows.filter((row) => row.status === status)
  const rows = {
    // The default background says nothing about the view.
    same: withStatus('same').filter(
      ({ kind }) => kind !== 'background' || mapView.background !== defaultBackgroundParam,
    ),
    missing: withStatus('missing'),
    different: withStatus('different'),
    extra: withStatus('extra'),
    unavailable: withStatus('unavailable'),
  }

  return { catalog, isLoading, rows }
}
