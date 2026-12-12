import { getLocationOpenersAt, type OpenTarget } from '@osm-editor-kit/street-imagery'
import { format, subYears } from 'date-fns'
import { useState } from 'react'
import { useMapInspectorClickLngLat } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { imageryMaxAgeYears, imageryOpenerIds } from './imageryLinks.const'
import { pointNearClick } from './osmUrls/pointNearClick'
import type { ToolsOption } from './ToolsSplitButton'

/** The street imagery services that have photos at the place the user clicked on the feature. */
export const useImageryOptions = (geometry: GeoJSON.Geometry): ToolsOption[] => {
  const { mapParam } = useMapParam()
  const clickLngLat = useMapInspectorClickLngLat()
  // Read the clock once, when the links first show: render has to give the same result each time.
  const [dateFrom] = useState(() => format(subYears(new Date(), imageryMaxAgeYears), 'yyyy-MM-dd'))

  const [lng, lat] = pointNearClick(geometry, clickLngLat)
  // 6 digits are about 10 cm; more only makes the links longer.
  const lngLat: [number, number] = [Number(lng.toFixed(6)), Number(lat.toFixed(6))]
  const target: OpenTarget = { lngLat, zoom: mapParam.zoom, dateFrom }

  return getLocationOpenersAt(lngLat)
    .filter((opener) => imageryOpenerIds.includes(opener.id))
    .map((opener) => ({
      id: opener.id,
      label: opener.label,
      href: opener.locationUrl(target),
      title: opener.requiresAccount ? 'Nur mit eigenem Zugang nutzbar' : undefined,
    }))
}
