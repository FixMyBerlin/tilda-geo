import type { ReactNode } from 'react'
import { twJoin } from 'tailwind-merge'
import { useMapFilterChipsBottom } from '../mapFilter/map-filter-chips-bottom-store'
import { mapOverlayBesideLayerControlsClassName } from '../mapOverlayChrome.const'
import { useLayerControlsOpen } from '../SidebarLayerControls/layer-controls-store'
import { modeIdentity } from './modeIdentity'
import { useCurrentMode } from './useCurrentMode'

/**
 * Horizontal box for overlays that are centered in the visible map: the whole map, minus the
 * layer-controls sheet while it is open (desktop). Shared by the hint and the drawing toolbars
 * so both move together.
 */
const useVisibleMapCenterClassName = () =>
  twJoin(
    'pointer-events-none absolute inset-x-2 flex justify-center',
    useLayerControlsOpen() && mapOverlayBesideLayerControlsClassName,
  )

type ToolbarRowProps = { children: ReactNode }

/**
 * Where the drawing toolbars of a mode sit: at the top of the visible map; below the floating
 * header buttons on a phone; below the chips of the map filter while there are any. Holds one or
 * more `ModeMapToolbar` groups side by side.
 */
export const ModeMapToolbarRow = ({ children }: ToolbarRowProps) => {
  const chipsBottom = useMapFilterChipsBottom()
  return (
    <div
      style={
        chipsBottom === undefined
          ? undefined
          : { top: `max(var(--toolbar-top), ${chipsBottom + 8}px)` }
      }
      className={twJoin(
        useVisibleMapCenterClassName(),
        'top-(--toolbar-top) z-1000 flex-wrap items-start gap-2 [--toolbar-top:3.5rem] sm:[--toolbar-top:0.625rem]',
      )}
    >
      {children}
    </div>
  )
}

type ToolbarProps = { children: ReactNode; 'aria-label': string }

/** One group of joined buttons in a `ModeMapToolbarRow`. */
export const ModeMapToolbar = ({ children, 'aria-label': ariaLabel }: ToolbarProps) => (
  <div
    className="pointer-events-auto isolate inline-flex rounded-md shadow-xs"
    role="group"
    aria-label={ariaLabel}
  >
    {children}
  </div>
)

type HintProps = {
  children: ReactNode
  /**
   * `visibleMap` (default): mid-map, centered in the part the open layer list does not cover.
   * `pin`: just below the center of the map, for a hint that belongs to the center pin.
   */
  anchor?: 'visibleMap' | 'pin'
}

/**
 * Short instruction on the map for the first step of a mode ("click to draw an area", "move
 * the map to place the pin"), in the accent of the mode. One sentence; the caller removes it
 * once the step is done. Never takes pointer events.
 *
 * Render it inside the map box (`RegionMap` children or next to it in `MapInterface`).
 */
export const ModeMapHint = ({ children, anchor = 'visibleMap' }: HintProps) => {
  const { accent } = modeIdentity[useCurrentMode().mode]
  const visibleMapCenterClassName = useVisibleMapCenterClassName()

  return (
    <div
      className={
        anchor === 'pin'
          ? 'pointer-events-none absolute inset-x-4 top-[calc(50%+2.5rem)] z-10 flex justify-center'
          : twJoin(visibleMapCenterClassName, 'top-1/2 z-10')
      }
    >
      <div
        className={twJoin(
          'max-w-md rounded-sm px-3 py-1.5 text-center text-sm text-balance shadow-md',
          accent.className,
          accent.invertedFgClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}
