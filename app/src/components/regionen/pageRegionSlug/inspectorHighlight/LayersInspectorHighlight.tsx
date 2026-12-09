import { Layer } from 'react-map-gl/maplibre'
import type { buildTildaLayerEntries } from '../Map/SourcesAndLayers/sortLayers/buildTildaLayerEntries'
import { inspectorHighlightSpec } from './inspectorHighlight'
import { useHoveredInspectorHighlight } from './useInspectorHighlight'

type Props = {
  layerEntries: ReturnType<typeof buildTildaLayerEntries>
}

/**
 * While a value is hovered in the inspector, draws the matching lines on the visible TILDA
 * sources, so no extra tiles load. Each highlight takes the `beforeId` of the topmost visible
 * layer of its source (entries come sorted by the layer order) and mounts after it, like
 * `LayerHighlight`.
 */
export const LayersInspectorHighlight = ({ layerEntries }: Props) => {
  const hovered = useHoveredInspectorHighlight()
  if (hovered === null) return null

  const { isSource, filter, color } = inspectorHighlightSpec(hovered)
  const topEntryBySource = new Map(
    layerEntries
      .filter((entry) => entry.visible && isSource(entry.sourceId))
      .map((entry) => [entry.sourceKey, entry]),
  )

  return Array.from(topEntryBySource.values(), ({ sourceKey, sourceLayer, layerProps }) => (
    <Layer
      key={sourceKey}
      id={`inspector-highlight--${sourceKey}`}
      type="line"
      source={sourceKey}
      source-layer={sourceLayer}
      beforeId={layerProps.beforeId}
      filter={filter}
      layout={{ 'line-cap': 'round', 'line-join': 'round' }}
      paint={{ 'line-color': color, 'line-width': 6, 'line-opacity': 0.85 }}
    />
  ))
}
