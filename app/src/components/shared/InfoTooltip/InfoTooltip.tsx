import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import { InformationCircleIcon } from '@heroicons/react/20/solid'
import { type ReactNode, useState } from 'react'

/**
 * Info icon with hover/focus tooltip. The tooltip is portaled to `document.body` and positioned
 * `fixed` — otherwise the Flächenfinder panel, a scroll container (`overflow-auto`), clips it;
 * a higher z-index doesn't help. It opens below the icon and flips above it when the viewport
 * has too little space below.
 */
export const InfoTooltip = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false)

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-start',
    strategy: 'fixed',
    whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })],
  })

  const hover = useHover(context, { move: false })
  const focus = useFocus(context)
  const dismiss = useDismiss(context)
  const role = useRole(context, { role: 'tooltip' })
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, focus, dismiss, role])

  return (
    <>
      <button
        type="button"
        aria-label="Hinweis anzeigen"
        className="cursor-help text-gray-400 hover:text-gray-600"
        {...getReferenceProps({ ref: refs.setReference })}
      >
        <InformationCircleIcon className="size-4" />
      </button>

      {open && (
        <FloatingPortal>
          <div
            className="pointer-events-none z-50 w-80 max-w-[calc(100vw-16px)] rounded bg-gray-800 px-2 py-1.5 text-xs font-normal text-white shadow-lg"
            {...getFloatingProps({ ref: refs.setFloating, style: floatingStyles })}
          >
            {children}
          </div>
        </FloatingPortal>
      )}
    </>
  )
}
