import { describe, expect, test } from 'vitest'
import type { InspectorKeyRow } from './inspectorRows.schema'
import { groupHasValue, rowHasValue } from './rowHasValue'

const pie: InspectorKeyRow = {
  key: 'composit_nps',
  chart: { type: 'pie', slices: [{ key: 'nps', label: 'NPS', color: '#000' }] },
}

describe('rowHasValue', () => {
  test.each<[string, InspectorKeyRow, Record<string, unknown>, boolean]>([
    ['a value', { key: 'a' }, { a: 'x' }, true],
    ['no value', { key: 'a' }, {}, false],
    ['0 as empty', { key: 'a' }, { a: 0 }, false],
    ['a composit row', { key: 'composit_maxspeed' }, {}, true],
    ['a pie with a slice', pie, { nps: '62%' }, true],
    ['a pie without slices', pie, { nps: '0%' }, false],
    [
      'a traffic sign of one direction',
      { key: 'traffic_sign' },
      { 'traffic_sign:forward': 'DE:237' },
      true,
    ],
    ['no traffic sign', { key: 'traffic_sign' }, {}, false],
  ])('%s', (_, row, properties, expected) => {
    expect(rowHasValue(row, properties)).toBe(expected)
  })
})

describe('groupHasValue', () => {
  test('counts a 0 only when its row shows', () => {
    expect(groupHasValue({ group: 'A', rows: [{ key: 'a' }] }, { a: 0 })).toBe(true)
    expect(groupHasValue({ group: 'A', rows: [{ key: 'a', hideIfEmpty: true }] }, { a: 0 })).toBe(
      false,
    )
    expect(groupHasValue({ group: 'A', rows: [{ key: 'a' }] }, {})).toBe(false)
  })
})
