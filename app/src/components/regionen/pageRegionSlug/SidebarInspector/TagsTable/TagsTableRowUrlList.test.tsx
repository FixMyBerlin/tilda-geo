/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { TagsTableRowUrlList } from './TagsTableRowUrlList'

afterEach(cleanup)

const mapillaryUrl =
  'https://tilda-geo.de/regionen/infravelo?map=18.8/52.515294/13.361572&config=l6jzgk.5ount5.5&v=2'

describe('TagsTableRowUrlList', () => {
  test('renders one URL as a short external link', () => {
    render(<TagsTableRowUrlList urls={[mapillaryUrl]} />)
    const link = screen.getByRole('link')
    expect(link.textContent).toBe('tilda-geo.de/regionen/infravelo…')
    expect(link.getAttribute('href')).toBe(mapillaryUrl)
    expect(link.getAttribute('title')).toBe(mapillaryUrl)
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.queryByRole('list')).toBeNull()
  })

  test('renders several URLs as a list', () => {
    render(<TagsTableRowUrlList urls={['https://a.de/x', 'https://a.de/x']} />)
    expect(screen.getByRole('list')).toBeTruthy()
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'a.de/x',
      'a.de/x',
    ])
  })
})
