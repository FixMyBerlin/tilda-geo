import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect } from 'react'
import {
  isTrafficSignCardImageId,
  parseTrafficSignCardImageId,
  trafficSignCardImagePrefix,
} from './trafficSignCardImageId'

const maxGeneratedImages = 400

// The ids of the images added per map, in insertion order. It outlives the effect, so images
// added before a re-run still count against the cap.
const addedByMap = new WeakMap<MapLibreMap, Set<string>>()

const addedOf = (map: MapLibreMap) => {
  const existing = addedByMap.get(map)
  if (existing) return existing
  const added = new Set<string>()
  addedByMap.set(map, added)
  return added
}

// The card ids of all features in the tiles the map holds right now, also outside the viewport.
// Removing an image reloads every tile that uses it, so only images outside this set are removed.
const cardIdsInLoadedTiles = (map: MapLibreMap) => {
  const ids = new Set<string>()
  for (const layer of map.getStyle().layers) {
    if (layer.type !== 'symbol' || !layer['source-layer']) continue
    if (!JSON.stringify(layer.layout?.['icon-image'] ?? '').includes(trafficSignCardImagePrefix)) {
      continue
    }
    for (const feature of map.querySourceFeatures(layer.source, {
      sourceLayer: layer['source-layer'],
    })) {
      const columns = feature.properties?.columns
      if (typeof columns === 'string') ids.add(`${trafficSignCardImagePrefix}${columns}`)
    }
  }
  return ids
}

/**
 * Generates the card images for the `traffic-sign-card|` ids that the symbol layer asks for.
 * MapLibre waits for the resolver before it lays out the tile. Only these ids are handled, so this
 * is registered for every map. The generator is loaded on first use.
 */
export const useTrafficSignCardImages = (map: MapLibreMap | undefined) => {
  useEffect(
    function resolveTrafficSignCardImages() {
      if (!map) return
      const added = addedOf(map)

      const resolveCardImage = async (id: string) => {
        if (!isTrafficSignCardImageId(id) || map.hasImage(id)) return
        const columns = parseTrafficSignCardImageId(id)
        if (!columns) {
          console.warn('Traffic sign card: the image id cannot be parsed', id)
          return
        }
        try {
          const { generateTrafficSignCardImage } = await import('./generateTrafficSignCardImage')
          const { imageData, pixelRatio } = await generateTrafficSignCardImage(columns)
          if (map.hasImage(id)) return
          map.addImage(id, imageData, { pixelRatio })
          added.add(id)
        } catch (error) {
          console.warn('Traffic sign card: generating the image failed', id, error)
        }
      }

      const removeUnusedCardImages = () => {
        if (added.size <= maxGeneratedImages) return
        const inUse = cardIdsInLoadedTiles(map)
        for (const id of added) {
          if (added.size <= maxGeneratedImages) break
          if (inUse.has(id)) continue
          added.delete(id)
          if (map.hasImage(id)) map.removeImage(id)
        }
      }

      map.setMissingStyleImageResolver(resolveCardImage)
      map.on('idle', removeUnusedCardImages)
      return function stopResolvingTrafficSignCardImages() {
        map.setMissingStyleImageResolver(null)
        map.off('idle', removeUnusedCardImages)
      }
    },
    [map],
  )
}
