import { ChevronLeftIcon } from '@heroicons/react/20/solid'
import { Square3Stack3DIcon } from '@heroicons/react/24/outline'
import type { ComponentPropsWithoutRef } from 'react'
import { twMerge } from 'tailwind-merge'
import { mobileControlButtonClassName } from '../mobile/mobileControlButton.const'

/**
 * Desktop close button of the category panel, next to its top edge: the layers icon with a chevron
 * that points where the panel moves.
 */
export const LayerControlsCloseButton = ({
  className,
  ...props
}: ComponentPropsWithoutRef<'button'>) => (
  <button
    type="button"
    aria-label="Kategorien schließen"
    aria-expanded
    className={twMerge(mobileControlButtonClassName, 'h-8.5 gap-0.5 px-1.5', className)}
    {...props}
  >
    <Square3Stack3DIcon className="size-5" aria-hidden />
    <ChevronLeftIcon className="size-4" aria-hidden />
  </button>
)
