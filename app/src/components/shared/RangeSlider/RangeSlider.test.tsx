/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { RangeSlider } from './RangeSlider'

type Options = { min?: number; max?: number; step?: number }

const firstCommit = (onCommit: ReturnType<typeof vi.fn>) => onCommit.mock.calls[0]?.[0]

const renderSlider = (
  value: { min?: number; max?: number } = {},
  { min = 0, max = 100, step = 1 }: Options = {},
) => {
  const onCommit = vi.fn()
  const element = (current: { min?: number; max?: number }) => (
    <RangeSlider
      label="Breite"
      min={min}
      max={max}
      step={step}
      value={current}
      onCommit={onCommit}
      formatValue={(n) => `${n} m`}
    />
  )
  const { rerender } = render(element(value))
  const lower = screen.getByRole('slider', { name: 'Breite: von' }) as HTMLInputElement
  const upper = screen.getByRole('slider', { name: 'Breite: bis' }) as HTMLInputElement
  return {
    onCommit,
    lower,
    upper,
    rerender: (next: { min?: number; max?: number }) => rerender(element(next)),
  }
}

describe('RangeSlider', () => {
  test('renders both inputs with their aria-labels and values', () => {
    const { lower, upper } = renderSlider({ min: 10, max: 50 })

    expect(lower.value).toBe('10')
    expect(upper.value).toBe('50')
    expect(screen.getByRole('group', { name: 'Breite' })).toBeTruthy()
    expect(screen.getByText('10 m')).toBeTruthy()
    expect(screen.getByText('50 m')).toBeTruthy()
  })

  test('undefined ends sit at the track ends and show the open-ended labels', () => {
    const { lower, upper } = renderSlider({})

    expect(lower.value).toBe('0')
    expect(upper.value).toBe('100')
    expect(screen.getByText('ab 0 m')).toBeTruthy()
    expect(screen.getByText('100 m und mehr')).toBeTruthy()
  })

  test('changing the lower handle and releasing commits once with an open upper end', () => {
    const { lower, onCommit } = renderSlider({ min: 10 })

    fireEvent.change(lower, { target: { value: '30' } })
    expect(onCommit).not.toHaveBeenCalled()

    fireEvent.pointerUp(lower)
    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(firstCommit(onCommit)).toStrictEqual({ min: 30, max: undefined })
  })

  test('the lower handle cannot exceed the upper handle and the upper cannot go below the lower', () => {
    const { lower, upper, onCommit } = renderSlider({ min: 10, max: 50 })

    fireEvent.change(lower, { target: { value: '80' } })
    expect(lower.value).toBe('50')

    fireEvent.change(upper, { target: { value: '5' } })
    expect(upper.value).toBe('50')

    fireEvent.pointerUp(lower)
    expect(firstCommit(onCommit)).toStrictEqual({ min: 50, max: 50 })
  })

  test('moving a handle back to the track end commits undefined for that end', () => {
    const { lower, onCommit } = renderSlider({ min: 10, max: 50 })

    fireEvent.change(lower, { target: { value: '0' } })
    fireEvent.keyUp(lower)

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(firstCommit(onCommit)).toStrictEqual({ min: undefined, max: 50 })
  })

  test('does not commit when the handles end where they started', () => {
    const { lower, upper, onCommit } = renderSlider({ min: 10, max: 50 })

    fireEvent.change(lower, { target: { value: '30' } })
    fireEvent.change(lower, { target: { value: '10' } })
    fireEvent.pointerUp(lower)
    fireEvent.blur(lower)

    fireEvent.pointerUp(upper)
    fireEvent.blur(upper)

    expect(onCommit).not.toHaveBeenCalled()
  })

  test('rounds decimals to the precision of the step', () => {
    const { lower, onCommit } = renderSlider(
      { min: 0.30000000000000004, max: 0.7000000000000001 },
      { min: 0, max: 1, step: 0.1 },
    )

    expect(screen.getByText('0.3 m')).toBeTruthy()
    expect(screen.getByText('0.7 m')).toBeTruthy()
    expect(screen.queryByText(/0\.30000000000000004/)).toBeNull()

    fireEvent.change(lower, { target: { value: '0.5' } })
    fireEvent.pointerUp(lower)
    expect(firstCommit(onCommit)).toStrictEqual({ min: 0.5, max: 0.7 })
  })

  test('handles follow a value changed from outside', () => {
    const { lower, upper, rerender } = renderSlider({ min: 10, max: 50 })

    rerender({})

    expect(lower.value).toBe('0')
    expect(upper.value).toBe('100')
  })

  test('disabled disables both inputs', () => {
    const onCommit = vi.fn()
    render(
      <RangeSlider
        label="Breite"
        min={0}
        max={100}
        step={1}
        value={{}}
        onCommit={onCommit}
        disabled
      />,
    )

    expect((screen.getByRole('slider', { name: 'Breite: von' }) as HTMLInputElement).disabled).toBe(
      true,
    )
    expect((screen.getByRole('slider', { name: 'Breite: bis' }) as HTMLInputElement).disabled).toBe(
      true,
    )
  })
})
