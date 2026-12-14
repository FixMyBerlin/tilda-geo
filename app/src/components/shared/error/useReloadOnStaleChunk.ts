import { useEffect } from 'react'

// After a deploy the hashed chunk files of the previous build are gone. A tab that still runs the
// old build then fails to load lazy route chunks (the server answers 404 as text/html). The
// messages differ per browser: Firefox, Chrome/Edge, Safari, and Vite's CSS preload.
const STALE_CHUNK_MESSAGE =
  /error loading dynamically imported module|Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS/i

// One reload per build and error: a tab that is stale again after the next deploy may reload again,
// while a build whose chunks stay missing shows the error page on the second try. The build id is
// needed because Safari's message does not name the missing file. A time window instead would loop
// as soon as page load plus error takes longer than the window.
const reloadStorageKey = (message: string) => `staleChunkReload:${__BUILD_ID__}:${message}`

const isStaleChunkError = (error: unknown): error is Error =>
  error instanceof Error && STALE_CHUNK_MESSAGE.test(error.message)

// Browsers use the same messages when the network is down or the app restarts during a deploy. A
// reload would then replace the app with the browser's or the proxy's error page.
const isPageReachable = async () => {
  try {
    const response = await fetch(window.location.href, { method: 'HEAD', cache: 'no-store' })
    return response.ok
  } catch {
    return false
  }
}

/** Reloads the page once when `error` is a failed chunk load, so the tab picks up the new build. */
export const useReloadOnStaleChunk = (error: unknown) => {
  useEffect(
    function reloadOnceForStaleChunk() {
      if (!isStaleChunkError(error)) return
      const storageKey = reloadStorageKey(error.message)
      let cancelled = false

      const reloadWhenReachable = async () => {
        if (!(await isPageReachable()) || cancelled) return
        try {
          if (sessionStorage.getItem(storageKey)) return
          sessionStorage.setItem(storageKey, '1')
        } catch {
          // No sessionStorage (privacy mode): without a guard a reload could loop, so do nothing.
          return
        }
        window.location.reload()
      }
      void reloadWhenReachable()

      return () => {
        cancelled = true
      }
    },
    [error],
  )
}
