import { StreetImageryPhotoViewer } from '@osm-editor-kit/street-imagery-react/viewer'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { useBreakpoint } from '@/components/shared/hooks/viewport/useBreakpoint'
import { linkStyles } from '@/components/shared/links/styles'
import { useStreetImageryParam } from './useStreetImageryParam'

/** The photo of `?photos.photo` in a box floating over the map. */
export const StreetImageryViewer = () => {
  const { providers, date, photo, setPhoto } = useStreetImageryParam()
  const { mapParam } = useMapParam()
  const isDesktop = useBreakpoint('sm')

  return (
    <StreetImageryPhotoViewer
      mapId="mainMap"
      zoom={mapParam.zoom}
      providers={providers}
      photo={photo}
      onPhotoChange={setPhoto}
      date={date}
      storageKey="tilda-street-imagery-viewer"
      // TILDA's focus colour instead of the package's fuchsia.
      resizeHandleColor="var(--color-yellow-500)"
      // Top left, right of the layer controls (their width plus the map's inset).
      defaultPosition={{ corner: 'top-left', left: isDesktop ? 240 : 8, top: isDesktop ? 12 : 64 }}
      linkClassName={linkStyles}
    />
  )
}
