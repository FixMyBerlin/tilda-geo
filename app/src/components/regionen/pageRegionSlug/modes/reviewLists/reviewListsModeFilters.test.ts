import { describe, expect, it } from 'vitest'
import { matchesReviewListFilters } from './reviewListsModeFilters'

const entry = {
  id: 42,
  status: 'OPEN',
  source: 'UPLOAD',
  authorName: 'Ada',
  authorOsmName: null,
  data: { prioritaet: '1', laenge_m: '120' },
}

describe('matchesReviewListFilters', () => {
  it('passes without filters', () => {
    expect(matchesReviewListFilters(entry, {})).toBe(true)
  })

  it('filters by status and source', () => {
    expect(matchesReviewListFilters(entry, { status: 'OPEN', source: 'UPLOAD' })).toBe(true)
    expect(matchesReviewListFilters(entry, { status: 'OK' })).toBe(false)
    expect(matchesReviewListFilters(entry, { source: 'MANUAL' })).toBe(false)
  })

  it('filters by property conditions', () => {
    expect(matchesReviewListFilters(entry, { by: { prioritaet: ['1'] } })).toBe(true)
    expect(matchesReviewListFilters(entry, { by: { prioritaet: ['2', '3'] } })).toBe(false)
    expect(matchesReviewListFilters(entry, { by: { laenge_m: { min: 100 } } })).toBe(true)
  })

  it('searches id, author and data case-insensitively', () => {
    expect(matchesReviewListFilters(entry, { search: '42' })).toBe(true)
    expect(matchesReviewListFilters(entry, { search: 'ada' })).toBe(true)
    expect(matchesReviewListFilters(entry, { search: 'LAENGE' })).toBe(true)
    expect(matchesReviewListFilters(entry, { search: 'gibtsnicht' })).toBe(false)
  })
})
