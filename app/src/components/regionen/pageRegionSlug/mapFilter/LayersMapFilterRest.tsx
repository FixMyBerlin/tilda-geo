import { Layer } from 'react-map-gl/maplibre'
import { useBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBackgroundParam'
import { beforeIdOnBackground } from '@/components/regionen/pageRegionSlug/Map/SourcesAndLayers/utils/beforeId'
import { useMapFilterRestLayers } from './useMapFilterRestLayers'

/** What the map filter rules out, in grey, below the styled layers. Not interactive. */
export const LayersMapFilterRest = () => {
  const restLayers = useMapFilterRestLayers()
  const { backgroundParam } = useBackgroundParam()

  return restLayers.map(({ layerProps, position }) => (
    <Layer
      key={layerProps.id}
      {...layerProps}
      beforeId={beforeIdOnBackground(position, backgroundParam)}
    />
  ))
}
