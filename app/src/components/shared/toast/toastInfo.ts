import { toast } from 'sonner'

type ToastInfoOptions = {
  id?: string | number
  description?: string
  duration?: number
}

/** Show a neutral hint toast. A stable `id` replaces the previous toast instead of stacking. */
export function toastInfo(message: string, options?: ToastInfoOptions) {
  toast.info(message, options)
}
