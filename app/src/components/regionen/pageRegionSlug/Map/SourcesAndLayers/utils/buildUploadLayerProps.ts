import type { ExpressionSpecification, FilterSpecification } from 'maplibre-gl'
import type { LayerProps } from 'react-map-gl/maplibre'
import { getDebugStyleForLayerType } from '@/components/regionen/pageRegionSlug/mapData/mapDataSubcategories/layers/debugLayerStyles'
import type { RenderableLayerType } from '@/components/regionen/pageRegionSlug/mapData/types'
import type { RegionDataset } from '@/server/uploads/queries/getUploadsForRegion.server'
import { wrapFilterWithAll } from './filterUtils/wrapFilterWithAll'

type UploadLayer = RegionDataset['layers'][number]
export type RenderableUploadLayer = Extract<UploadLayer, { type: RenderableLayerType }>

type BuildUploadLayerPropsParams = {
  layer: RenderableUploadLayer
  layerId: string
  sourceId: string
  debugLayerStyles: boolean
  beforeId?: string
  sourceLayer?: 'default'
  featureFilter?: ExpressionSpecification
}

/** Build LayerProps from upload config layer. Same switch-on-type rhythm as buildTildaLayerProps; shared by Static and System dataset layers. */
export function buildUploadLayerProps({
  layer,
  layerId,
  sourceId,
  debugLayerStyles,
  beforeId,
  sourceLayer,
  featureFilter,
}: BuildUploadLayerPropsParams) {
  const layerFilter: FilterSpecification = debugLayerStyles
    ? (['all'] as const)
    : wrapFilterWithAll(layer.filter)
  // The filters of the layers are expressions (see `wrapFilterWithAll`), so they combine with one.
  const filter: FilterSpecification = featureFilter
    ? (['all', layerFilter, featureFilter] as FilterSpecification)
    : layerFilter
  const base = {
    id: layerId,
    source: sourceId,
    filter,
    ...(beforeId !== undefined && { beforeId }),
    ...(sourceLayer !== undefined && { 'source-layer': sourceLayer }),
    ...(typeof layer.minzoom === 'number' && { minzoom: layer.minzoom }),
    ...(typeof layer.maxzoom === 'number' && { maxzoom: layer.maxzoom }),
  }
  const debugStyle = debugLayerStyles ? getDebugStyleForLayerType(layer.type) : undefined
  const layout = debugStyle ? { ...debugStyle.layout } : { ...layer.layout }
  const paint = debugStyle ? debugStyle.paint : layer.paint

  switch (layer.type) {
    case 'fill':
      return { ...base, type: 'fill', layout, paint } satisfies Extract<
        LayerProps,
        { type: 'fill' }
      >
    case 'line':
      return { ...base, type: 'line', layout, paint } satisfies Extract<
        LayerProps,
        { type: 'line' }
      >
    case 'circle':
      return { ...base, type: 'circle', layout, paint } satisfies Extract<
        LayerProps,
        { type: 'circle' }
      >
    case 'symbol':
      return { ...base, type: 'symbol', layout, paint } satisfies Extract<
        LayerProps,
        { type: 'symbol' }
      >
    case 'heatmap':
      return { ...base, type: 'heatmap', layout, paint } satisfies Extract<
        LayerProps,
        { type: 'heatmap' }
      >
  }
}
