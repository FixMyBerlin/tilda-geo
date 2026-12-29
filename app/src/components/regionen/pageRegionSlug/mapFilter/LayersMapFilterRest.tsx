import { Layer } from 'react-map-gl/maplibre'
import { useBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBackgroundParam'
import { LayerHighlight } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/LayerHighlight'
import { beforeIdOnBackground } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/beforeId'
import { useMapFilterRestLayers } from './useMapFilterRestLayers'

// Quieter than the orange of the matches.
const HOVER_COLOR = '#4b5563'

/** What the map filter rules out, in grey, below the styled layers, with its highlights. */
export const LayersMapFilterRest = () => {
  const restLayers = useMapFilterRestLayers()
  const { backgroundParam } = useBackgroundParam()

  return restLayers.map(({ layerProps, position, highlight }) => {
    const beforeId = beforeIdOnBackground(position, backgroundParam)
    return highlight ? (
      <LayerHighlight
        key={layerProps.id}
        {...layerProps}
        beforeId={beforeId}
        hoverColor={HOVER_COLOR}
      />
    ) : (
      <Layer key={layerProps.id} {...layerProps} beforeId={beforeId} />
    )
  })
}
