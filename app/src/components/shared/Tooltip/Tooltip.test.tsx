/** @vitest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { Tooltip } from './Tooltip'

describe('Tooltip', () => {
  test('a click on the tooltip does not reach the button around its trigger', async () => {
    const onClick = vi.fn()
    render(
      <button type="button" onClick={onClick}>
        <Tooltip as="span" text="Hinweis">
          <span>Icon</span>
        </Tooltip>
      </button>,
    )
    fireEvent.mouseEnter(screen.getByText('Icon').parentElement as HTMLElement)
    fireEvent.click(await screen.findByRole('tooltip'))
    expect(onClick).not.toHaveBeenCalled()
  })

  test('hovering while disabled does not open it once it is enabled again', async () => {
    const tooltip = (disabled: boolean) => (
      <Tooltip text="Hinweis" disabled={disabled}>
        <span>Icon</span>
      </Tooltip>
    )
    const { rerender } = render(tooltip(true))
    fireEvent.mouseEnter(screen.getByText('Icon').parentElement as HTMLElement)
    // Longer than the open delay.
    await new Promise((resolve) => setTimeout(resolve, 150))
    rerender(tooltip(false))
    expect(screen.queryByRole('tooltip')).toBeNull()

    fireEvent.mouseLeave(screen.getByText('Icon').parentElement as HTMLElement)
    fireEvent.mouseEnter(screen.getByText('Icon').parentElement as HTMLElement)
    await waitFor(() => expect(screen.getByRole('tooltip')).toBeTruthy())
  })
})
