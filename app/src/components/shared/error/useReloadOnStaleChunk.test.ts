/** @vitest-environment jsdom */
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useReloadOnStaleChunk } from './useReloadOnStaleChunk'

const safariError = () => new TypeError('Importing a module script failed.')
const reload = vi.fn()
const fetchMock = vi.fn()

// Lets the pending reachability check settle before asserting that nothing happened.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('useReloadOnStaleChunk', () => {
  beforeEach(() => {
    sessionStorage.clear()
    reload.mockReset()
    fetchMock.mockReset().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('location', { href: 'http://localhost/regionen/berlin', reload })
    vi.stubGlobal('__BUILD_ID__', 'build-1')
  })
  afterEach(() => vi.unstubAllGlobals())

  test('reloads once per build for the same error', async () => {
    const error = safariError()
    renderHook(() => useReloadOnStaleChunk(error))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    const secondError = safariError()
    renderHook(() => useReloadOnStaleChunk(secondError))
    await settle()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  test('reloads again when the next build is stale, too', async () => {
    const error = safariError()
    renderHook(() => useReloadOnStaleChunk(error))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    vi.stubGlobal('__BUILD_ID__', 'build-2')
    const secondError = safariError()
    renderHook(() => useReloadOnStaleChunk(secondError))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(2))
  })

  test('keeps the error page while the app is unreachable and reloads on a later try', async () => {
    const error = safariError()
    fetchMock.mockResolvedValueOnce({ ok: false })
    renderHook(() => useReloadOnStaleChunk(error))
    await settle()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    renderHook(() => useReloadOnStaleChunk(error))
    await settle()
    expect(reload).not.toHaveBeenCalled()

    renderHook(() => useReloadOnStaleChunk(error))
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
  })

  test('ignores other errors', async () => {
    const error = new Error('Region not found')
    renderHook(() => useReloadOnStaleChunk(error))
    await settle()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})
