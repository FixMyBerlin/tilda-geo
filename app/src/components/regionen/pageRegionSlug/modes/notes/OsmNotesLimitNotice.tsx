import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { ModeZoomNotice } from '../ModeZoomNotice'
import { OSM_NOTES_BBOX_LIMIT, osmNotesHitBboxLimit } from './osmNotesQueryOptions'
import { useOsmNotesQuery } from './useOsmNotesQuery'

/**
 * OSM `/notes.json?bbox=` returns at most 100 notes (most recently updated), with no truncated
 * flag in the body. Show this when the page is full so a dense view is not mistaken for all notes.
 */
export const OsmNotesLimitNotice = () => {
  const { data } = useOsmNotesQuery()
  const { mapParam } = useMapParam()
  const count = data?.features.length ?? 0
  if (!osmNotesHitBboxLimit(count)) return null

  return (
    <ModeZoomNotice zoom={Math.min((mapParam?.zoom ?? 0) + 1, 22)}>
      OpenStreetMap liefert höchstens {OSM_NOTES_BBOX_LIMIT} zuletzt geänderte Hinweise in diesem
      Kartenausschnitt. Zoome näher heran, um alle zu sehen.
    </ModeZoomNotice>
  )
}
