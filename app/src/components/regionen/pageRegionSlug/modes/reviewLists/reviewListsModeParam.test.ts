import { describe, expect, test } from 'vitest'
import { compactReviewListsModeParam, zodReviewListsModeParam } from './reviewListsModeParam'

describe('reviewListsModeParam', () => {
  test('parses a flat rl object with key', () => {
    expect(zodReviewListsModeParam.parse({ key: 7, search: 'foo', status: 'OPEN' })).toEqual({
      key: 7,
      search: 'foo',
      status: 'OPEN',
    })
  })

  test('one invalid field is dropped, the rest is kept', () => {
    expect(zodReviewListsModeParam.parse({ key: 7, search: 'foo', status: 'INVALID' })).toEqual({
      key: 7,
      search: 'foo',
    })
  })

  test('source accepts SPACE_FINDER and drops unknown values', () => {
    expect(zodReviewListsModeParam.parse({ key: 7, source: 'SPACE_FINDER' })).toEqual({
      key: 7,
      source: 'SPACE_FINDER',
    })
    expect(zodReviewListsModeParam.parse({ key: 7, source: 'OTHER' })).toEqual({ key: 7 })
  })

  test('compactReviewListsModeParam omits defaults', () => {
    expect(compactReviewListsModeParam({ extent: 'view' })).toBeUndefined()
    expect(compactReviewListsModeParam({ key: 3, extent: 'all', status: 'OK' })).toEqual({
      key: 3,
      extent: 'all',
      status: 'OK',
    })
    expect(compactReviewListsModeParam({ new: true })).toEqual({ new: true })
  })

  test('move: true parses and survives compactReviewListsModeParam', () => {
    expect(zodReviewListsModeParam.parse({ move: true })).toEqual({ move: true })
    expect(compactReviewListsModeParam({ move: true })).toEqual({ move: true })
    expect(compactReviewListsModeParam({ key: 3, move: true })).toEqual({ key: 3, move: true })
  })

  test('falsy or absent move is omitted', () => {
    expect(zodReviewListsModeParam.parse({})).toEqual({})
    expect(compactReviewListsModeParam({})).toBeUndefined()
    expect(compactReviewListsModeParam({ move: undefined })).toBeUndefined()
    expect(compactReviewListsModeParam({ key: 3 })).toEqual({ key: 3 })
  })

  test('by keeps valid conditions and compact drops empty ones', () => {
    expect(
      zodReviewListsModeParam.parse({ by: { prioritaet: ['1'], laenge_m: { min: 10 } } }),
    ).toEqual({ by: { prioritaet: ['1'], laenge_m: { min: 10 } } })
    expect(zodReviewListsModeParam.parse({ key: 3, by: { prioritaet: 5 } })).toEqual({ key: 3 })
    expect(zodReviewListsModeParam.parse({ by: { prioritaet: 5, typ: ['a'] } })).toEqual({
      by: { typ: ['a'] },
    })
    expect(compactReviewListsModeParam({ by: { a: [], b: {}, c: { q: ' ' }, d: ['x'] } })).toEqual({
      by: { d: ['x'] },
    })
    expect(compactReviewListsModeParam({ by: { a: [] } })).toBeUndefined()
  })
})
