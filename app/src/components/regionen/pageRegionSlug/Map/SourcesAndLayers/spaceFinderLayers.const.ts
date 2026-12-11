// Ids of the Flächenfinder map layers. They live apart from `SourcesLayersSpaceFinder` so the
// region map and the inspector can name them without loading the Flächenfinder code, which
// `RegionMap` only loads in the Flächenfinder mode.

export type HexagonGrid = 'coarse' | 'fine'

// One source per grid, each pinned to its H3 resolution with `res` (see
// spaceFinderHexagonResolution.ts). Around the switch both are drawn: one grid colored, the other
// only as fading outlines.
export const spaceFinderHexagonsSourceIds: Record<HexagonGrid, string> = {
  coarse: 'space-finder-hexagons-coarse-source',
  fine: 'space-finder-hexagons-fine-source',
}
export const spaceFinderHexagonsLayerIds: Record<HexagonGrid, string> = {
  coarse: 'space-finder-hexagons-coarse',
  fine: 'space-finder-hexagons-fine',
}
/** MVT layer name of the `space_finder_hexagons` tile function (see registerSpaceFinderFunctions.server.ts). */
export const spaceFinderHexagonsSourceLayer = 'space_finder_hexagons'

export const CANDIDATE_LIST_ITEM_ID_PREFIX = 'spaceFinder-candidate-'
export const spaceFinderCandidateListItemId = (h3Id: string) =>
  `${CANDIDATE_LIST_ITEM_ID_PREFIX}${h3Id}`
