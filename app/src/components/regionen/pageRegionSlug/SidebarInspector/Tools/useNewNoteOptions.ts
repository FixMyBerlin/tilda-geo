import { useNavigate } from '@tanstack/react-router'
import { bbox } from '@turf/turf'
import { useMap } from 'react-map-gl/maplibre'
import type { StoreFeaturesInspector } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useMapActions } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useOsmNotesActions } from '@/components/regionen/pageRegionSlug/hooks/mapState/userMapNotes'
import { serializeMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/utils/mapParam'
import type { MapDataOsmIdConfig } from '@/components/regionen/pageRegionSlug/mapData/types'
import {
  compactNotesModeParam,
  type NotesModeParam,
  zodNotesModeParam,
} from '@/components/regionen/pageRegionSlug/modes/notes/notesModeParam'
import { useAllowInternalNotes } from '@/components/regionen/pageRegionSlug/modes/notes/useAllowInternalNotes'
import { useRegion } from '@/components/regionen/pageRegionSlug/regionUtils/useRegion'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import { extractOsmTypeIdByConfig } from './osmUrls/extractOsmTypeIdByConfig'
import { pointFromGeometry } from './osmUrls/pointFromGeometry'
import type { ToolsOption } from './ToolsSplitButton'

type Props = {
  properties: StoreFeaturesInspector['inspectorFeatures'][number]['properties']
  geometry: StoreFeaturesInspector['inspectorFeatures'][number]['geometry']
  osmIdConfig: MapDataOsmIdConfig | undefined
}

/**
 * A new OSM note and a new internal note on the feature, each where the region
 * has it. Both open the Hinweise mode with the pin on the feature.
 */
export const useNewNoteOptions = ({ properties, geometry, osmIdConfig }: Props): ToolsOption[] => {
  const { mainMap } = useMap()
  const navigate = useNavigate({ from: '/regionen/$regionSlug' })
  const { setOsmNewNoteFeature, setNewNoteTildaDeeplink } = useOsmNotesActions()
  const { clearInspectorFeatures } = useMapActions()
  const region = useRegion()
  const allowInternalNotes = useAllowInternalNotes()

  const { osmType, osmId } = extractOsmTypeIdByConfig(properties, osmIdConfig)
  if (!region || !mainMap || !properties || !geometry || !osmType || !osmId) return []

  const startNote = (key: (prev: NotesModeParam) => NotesModeParam['key']) => {
    setOsmNewNoteFeature({ geometry, osmType, osmId })
    setNewNoteTildaDeeplink(window.location.href)
    clearInspectorFeatures()
    // Zoom > 17 so roundByZoom keeps 5 decimal places if the create param is bookmarked.
    const [lng, lat] = pointFromGeometry(geometry)
    const bounds = bbox(geometry) as [number, number, number, number]
    mainMap.fitBounds(bounds, { padding: 100, maxZoom: 17 })
    void navigate({
      to: '/regionen/$regionSlug/hinweise',
      search: (prev) => {
        const next = { ...prev }
        const prevNotes = zodNotesModeParam.safeParse(prev[searchParamsRegistry.notes]).data ?? {}
        next[searchParamsRegistry.notes] = compactNotesModeParam({
          ...prevNotes,
          key: key(prevNotes),
          new: serializeMapParam({ zoom: 18, lng, lat }),
        })
        delete next[searchParamsRegistry.f]
        return next
      },
      replace: true,
    })
  }

  const options: ToolsOption[] = []
  if (region.notesOsm) {
    options.push({
      id: 'osm',
      label: 'OSM',
      title: 'Öffentlicher Hinweis auf OpenStreetMap',
      onClick: () => startNote(() => (region.notesInternal ? 'osm' : undefined)),
    })
  }
  if (allowInternalNotes) {
    options.push({
      id: 'internal',
      label: 'TILDA',
      title: 'Hinweis nur für die Mitglieder der Region',
      onClick: () => startNote((prev) => (prev.key === 'osm' ? undefined : prev.key)),
    })
  }
  return options
}
