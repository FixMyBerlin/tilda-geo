import { SourcesLayersSpaceFinder } from '../../Map/SourcesAndLayers/SourcesLayersSpaceFinder'
import { SpaceFinderMapDrawing } from './drawing/SpaceFinderMapDrawing'

/**
 * The map side of the Flächenfinder mode: the result hexagons with their control layers and the
 * drawing surface of the study area. `RegionMap` loads it lazily and only in this mode, so the
 * other region pages do not load the Flächenfinder code.
 */
export default function SpaceFinderMap() {
  return (
    <>
      <SourcesLayersSpaceFinder />
      <SpaceFinderMapDrawing />
    </>
  )
}
