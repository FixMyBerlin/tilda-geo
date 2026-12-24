import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { qaMinZoom } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/SourcesLayersQa'
import { ModeZoomNotice } from '../ModeZoomNotice'

/** Shown at the top of the QA list while the map is below the QA layer minzoom. */
export const QaZoomNotice = () => {
  const { mapParam } = useMapParam()

  if ((mapParam?.zoom ?? 0) >= qaMinZoom) return null

  return (
    <ModeZoomNotice zoom={qaMinZoom}>
      Die Daten zur Qualitätssicherung sind ab Zoomstufe {qaMinZoom}+ sichtbar.
    </ModeZoomNotice>
  )
}
