// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapFilterKey } from './mapFilterKeys'
import { MapFilterText } from './MapFilterText'

const nameKey: MapFilterKey = {
  key: 'name',
  kind: 'text',
  label: 'Name',
  values: [],
  format: 'string',
  subKeys: [],
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('MapFilterText', () => {
  it('applies the text after a pause', () => {
    const onChange = vi.fn()
    render(<MapFilterText filterKey={nameKey} text="" onChange={onChange} />)
    fireEvent.change(screen.getByRole('searchbox', { name: 'Name' }), {
      target: { value: 'haupt' },
    })
    expect(onChange).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(onChange).toHaveBeenCalledWith('haupt')
  })

  it('applies the text on Enter without waiting', () => {
    const onChange = vi.fn()
    render(<MapFilterText filterKey={nameKey} text="" onChange={onChange} />)
    const input = screen.getByRole('searchbox', { name: 'Name' })
    fireEvent.change(input, { target: { value: 'haupt' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('haupt')
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('reports no text for a blank text', () => {
    const onChange = vi.fn()
    render(<MapFilterText filterKey={nameKey} text="haupt" onChange={onChange} />)
    const input = screen.getByRole('searchbox', { name: 'Name' })
    fireEvent.change(input, { target: { value: '  ' } })
    fireEvent.blur(input)
    expect(onChange).toHaveBeenCalledWith('')
  })

  it('follows the applied text when it is removed from outside', () => {
    const { rerender } = render(
      <MapFilterText filterKey={nameKey} text="haupt" onChange={vi.fn()} />,
    )
    const input = screen.getByRole('searchbox', { name: 'Name' }) as HTMLInputElement
    expect(input.value).toBe('haupt')

    fireEvent.change(input, { target: { value: 'haupts' } })
    fireEvent.blur(input)
    rerender(<MapFilterText filterKey={nameKey} text="" onChange={vi.fn()} />)
    expect(input.value).toBe('')
  })
})
