import type { ReactNode } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import { twMerge } from 'tailwind-merge'
import { ZoomInfoIcon } from '../zoomHint/ZoomInfoIcon'
import { modePanelSmallButtonClassName } from './modePanel.const'

type Props = {
  /** Where the button zooms to. */
  zoom: number
  children: ReactNode
}

/** Shown at the top of the list of a mode while the map has to be zoomed in to show all of it. */
export const ModeZoomNotice = ({ zoom, children }: Props) => {
  const { mainMap } = useMap()
  return (
    <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-yellow-200 bg-yellow-50 px-4 py-2">
      <p className="flex items-start gap-1.5 text-sm text-yellow-900">
        <ZoomInfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{children}</span>
      </p>
      <button
        type="button"
        className={twMerge(modePanelSmallButtonClassName, 'shrink-0 border-yellow-300 bg-white')}
        disabled={!mainMap}
        onClick={() => {
          mainMap?.zoomTo(zoom, { duration: 600 })
        }}
      >
        Hineinzoomen
      </button>
    </div>
  )
}
