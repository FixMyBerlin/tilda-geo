import { AnimatePresence, motion, type Transition, type Variants } from 'motion/react'
import { twJoin } from 'tailwind-merge'
import { useMapActions } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useOptimisticMode } from '@/components/regionen/pageRegionSlug/modes/useCurrentMode'
import { useElementSize } from '@/components/shared/hooks/useElementSize'
import { useBreakpoint } from '@/components/shared/hooks/viewport/useBreakpoint'
import { playwrightTestId } from '@/components/shared/utils/playwright'
import {
  mapOverlayLayerControlsWidthClassName,
  mapOverlayMaxHeightClassName,
  mapOverlayRightOfLayerControlsClassName,
  mapOverlaySheetClassName,
} from '../mapOverlayChrome.const'
import { Categories } from './Categories/Categories'
import { useLayerControlsActions, useLayerControlsOpen } from './layer-controls-store'
import { LayerControlsCloseButton } from './LayerControlsCloseButton'
import { LayerControlsOpenButton } from './LayerControlsOpenButton'
import { LayerControlsTopRow } from './LayerControlsTopRow'
import { StaticDatasetCategories } from './StaticDatasets/StaticDatasetCategories'
import { StreetImageryControls } from './StreetImagery/StreetImageryControls'

const PANEL_ID = 'sidebar-layer-controls'

/** Center of the reopen button (overlay inset + half of `size-13`) in the panel's box. */
const SUCK_ORIGIN = '2.125rem 2.125rem'

const PANEL_VARIANTS = {
  open: { scale: 1, opacity: 1 },
  closed: { scale: 0.08, opacity: 0 },
} satisfies Variants

/** Accelerate into the button — stronger than the modal's 0.92 / 25% offset. */
const CLOSE_TRANSITION = { duration: 0.22, ease: [0.45, 0, 1, 0.2] } satisfies Transition

/** Ease out of the button — no overshoot. */
const OPEN_TRANSITION = { duration: 0.22, ease: [0.16, 1, 0.3, 1] } satisfies Transition

export const SidebarLayerControls = () => {
  const isSmBreakpointOrAbove = useBreakpoint('sm')
  const { updateSidebarSize } = useMapActions()
  const mode = useOptimisticMode()
  const open = useLayerControlsOpen()
  const { setOpenForMode } = useLayerControlsActions()

  const ref = useElementSize((size) => {
    if (!open || size.height < 1) {
      updateSidebarSize({ width: 0, height: 0 })
      return
    }
    updateSidebarSize(size)
  })

  // On mobile the layer controls are rendered via MobileLayerButton (bottom sheet).
  if (!isSmBreakpointOrAbove) {
    return null
  }

  return (
    <>
      <AnimatePresence>
        {open ? (
          <LayerControlsTopRow key="open" className={mapOverlayRightOfLayerControlsClassName}>
            <LayerControlsCloseButton
              onClick={() => setOpenForMode(mode, false)}
              aria-controls={PANEL_ID}
              data-testid={playwrightTestId('sidebar-layer-controls-close')}
            />
          </LayerControlsTopRow>
        ) : (
          <LayerControlsTopRow key="closed" className="left-(--map-overlay-inset)">
            <LayerControlsOpenButton
              expanded={false}
              onClick={() => setOpenForMode(mode, true)}
              aria-controls={PANEL_ID}
              data-testid={playwrightTestId('sidebar-layer-controls-open')}
            />
          </LayerControlsTopRow>
        )}
      </AnimatePresence>

      <motion.section
        id={PANEL_ID}
        ref={ref}
        initial={false}
        variants={PANEL_VARIANTS}
        animate={open ? 'open' : 'closed'}
        transition={open ? OPEN_TRANSITION : CLOSE_TRANSITION}
        inert={!open}
        aria-hidden={!open}
        data-testid={playwrightTestId('sidebar-layer-controls')}
        style={{ transformOrigin: SUCK_ORIGIN }}
        className={twJoin(
          'absolute z-20 flex flex-col overflow-hidden text-pretty',
          mapOverlayLayerControlsWidthClassName,
          mapOverlayMaxHeightClassName,
          'top-(--map-overlay-inset) left-(--map-overlay-inset)',
          mapOverlaySheetClassName,
          !open && 'pointer-events-none',
        )}
      >
        {/* The content keeps the width of the panel, so no text wraps differently when the list starts
            to scroll. The scrollbar is as wide as the `px-2` of the rows and covers only that. */}
        <div
          className={twJoin(
            'min-h-0 overflow-x-hidden overflow-y-auto pb-px',
            '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300',
            // Firefox. Chrome ignores the width above when this is set.
            'supports-[not_selector(::-webkit-scrollbar)]:[scrollbar-width:thin]',
          )}
        >
          <div className={mapOverlayLayerControlsWidthClassName}>
            <Categories />
            <StaticDatasetCategories />
            <StreetImageryControls />
          </div>
        </div>
      </motion.section>
    </>
  )
}
