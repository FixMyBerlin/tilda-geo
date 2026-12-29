import { LocationPickOverlay } from '@osm-editor-kit/street-imagery-react'

/**
 * While an "open in …" service is armed (layer controls): a hint over the map and a ring that
 * follows the pointer. The click itself is handled by `<LocationPickOnMap>` inside the map.
 */
export const StreetImageryPickOverlay = () => (
  <LocationPickOverlay
    mapId="mainMap"
    hintPositionClassName="inset-x-4 top-[calc(var(--map-chrome-top-inset,0px)+4rem)] sm:top-4"
    hintClassName="gap-2 rounded-sm bg-yellow-400 py-1.5 pr-1.5 pl-3 text-sm text-yellow-950 shadow-md"
    cancelClassName="cursor-pointer rounded-sm p-1 hover:bg-yellow-500 focus:ring-2 focus:ring-yellow-700 focus:outline-none"
    ringClassName="border-2 border-yellow-500 bg-yellow-400/20 shadow-[0_0_0_1px_rgba(255,255,255,0.9)]"
  />
)
