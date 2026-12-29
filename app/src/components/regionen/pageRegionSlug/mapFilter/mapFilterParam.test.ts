import { describe, expect, test } from 'vitest'
import {
  compactMapFilterParam,
  mapFilterParamAfterChange,
  zodMapFilterParam,
} from './mapFilterParam'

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

describe('the pause in the param', () => {
  test('a link without it is not paused, a broken value is dropped', () => {
    expect(zodMapFilterParam.parse({ by })).toEqual({ by })
    expect(zodMapFilterParam.parse({ by, off: true })).toEqual({ by, off: true })
    expect(zodMapFilterParam.parse({ by, off: 'yes' }).off).toBeUndefined()
  })

  test('there is no pause without conditions', () => {
    expect(compactMapFilterParam({ by, off: true })).toEqual({ by, off: true })
    expect(compactMapFilterParam({ by: { bikelanes: {} }, off: true })).toBeUndefined()
  })
})

describe('mapFilterParamAfterChange', () => {
  const paused = { by, off: true as const }

  test('a new or changed condition ends the pause', () => {
    const added = { by: { ...by, roads: { road: ['primary'] } } }
    expect(mapFilterParamAfterChange(paused, added)).toEqual(added)
    const changed = { by: { bikelanes: { ...by.bikelanes, surface: ['asphalt', 'sett'] } } }
    expect(mapFilterParamAfterChange(paused, changed)).toEqual(changed)
  })

  test('taking a condition out keeps it', () => {
    const removed = { by: { bikelanes: { width: { min: 2 } } } }
    expect(mapFilterParamAfterChange(paused, removed)).toEqual({ ...removed, off: true })
    expect(mapFilterParamAfterChange(paused, {})).toBeUndefined()
  })

  test('`unmatched` stays as long as there is a condition', () => {
    const hidden = { by, unmatched: 'hidden' as const }
    const removed = { by: { bikelanes: { width: { min: 2 } } } }
    expect(mapFilterParamAfterChange(hidden, removed)).toEqual({ ...removed, unmatched: 'hidden' })
    const added = { by: { ...by, roads: { road: ['primary'] } } }
    expect(mapFilterParamAfterChange({ ...hidden, off: true }, added)).toEqual({
      ...added,
      unmatched: 'hidden',
    })
    expect(mapFilterParamAfterChange(hidden, {})).toBeUndefined()
  })

  test('a filter that is not paused stays so', () => {
    expect(mapFilterParamAfterChange({ by }, { by: { bikelanes: { width: { min: 2 } } } })).toEqual(
      {
        by: { bikelanes: { width: { min: 2 } } },
      },
    )
  })
})
