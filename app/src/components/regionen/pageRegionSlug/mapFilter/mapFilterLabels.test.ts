import { describe, expect, test } from 'vitest'
import type { MapFilterKey } from './mapFilterKeys'
import { mapFilterConditionSummary, mapFilterCountSummary } from './mapFilterLabels'

const ids = {
  key: 'objectids',
  kind: 'ids',
  label: 'Linien',
  values: [],
  format: 'string',
  subKeys: [],
} satisfies MapFilterKey
const condition = { kind: 'ids' as const, key: 'objectids', values: ['557'] }

describe('mapFilterConditionSummary of an id list', () => {
  test('shows the entry as it is, or with the text given for it', () => {
    expect(mapFilterConditionSummary(ids, condition)).toBe('557')
    expect(mapFilterConditionSummary(ids, condition, new Map([['557', 'R1']]))).toBe('R1')
  })
})

test('mapFilterCountSummary counts several values and leaves one to its text', () => {
  expect(mapFilterCountSummary({ ...condition, values: ['1', '557'] })).toBe('2 ausgewählt')
  expect(mapFilterCountSummary(condition)).toBeUndefined()
  expect(mapFilterCountSummary({ kind: 'range', key: 'width', min: 2 })).toBeUndefined()
})
