import { describe, expect, test } from 'vitest'
import { compactMapFilterParam, zodMapFilterParam } from './mapFilterParam'

const by = { bikelanes: { surface: ['asphalt'], width: { min: 2 } } }

describe('`unmatched` in the param', () => {
  test('a link without it stays as it is, a broken value is dropped', () => {
    expect(zodMapFilterParam.parse({ by })).toEqual({ by })
    expect(zodMapFilterParam.parse({ by, unmatched: 'hidden' })).toEqual({
      by,
      unmatched: 'hidden',
    })
    expect(zodMapFilterParam.parse({ by, unmatched: 'grey' }).unmatched).toBeUndefined()
  })

  test('it goes with the last condition', () => {
    expect(compactMapFilterParam({ by, unmatched: 'hidden' })).toEqual({ by, unmatched: 'hidden' })
    expect(compactMapFilterParam({ by: { bikelanes: {} }, unmatched: 'hidden' })).toBeUndefined()
  })
})
