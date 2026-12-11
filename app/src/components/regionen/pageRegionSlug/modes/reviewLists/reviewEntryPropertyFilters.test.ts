import { describe, expect, test } from 'vitest'
import { deriveReviewPropertyFilterKeys } from './reviewEntryPropertyFilters'

const many = (count: number, value: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => value(index))

describe('deriveReviewPropertyFilterKeys', () => {
  test('few values become enum, many numbers become number, ids and text are left out', () => {
    const datas = many(40, (index) => String(index)).map((index) => ({
      id: `w${index}-n1`,
      prioritaet: String((Number(index) % 3) + 1),
      laenge_m: `${index}.5`,
      name: `Straße ${index}`,
    }))
    expect(deriveReviewPropertyFilterKeys(datas)).toEqual([
      { key: 'prioritaet', kind: 'enum', values: ['1', '2', '3'] },
      { key: 'laenge_m', kind: 'number', range: { min: 0.5, max: 39.5 } },
    ])
  })

  test('an enum key missing on some entries offers the empty value first', () => {
    expect(
      deriveReviewPropertyFilterKeys([{ typ: 'b' }, undefined, { typ: 'a' }, { typ: 'b' }]),
    ).toEqual([{ key: 'typ', kind: 'enum', values: ['', 'a', 'b'] }])
  })

  test('values that never repeat and a single constant value are not offered', () => {
    expect(
      deriveReviewPropertyFilterKeys([
        { id: 'a', typ: 'x' },
        { id: 'b', typ: 'x' },
      ]),
    ).toEqual([])
  })

  test('numbers sort numerically', () => {
    const datas = ['10', '9', '1', '9'].map((teile) => ({ teile }))
    expect(deriveReviewPropertyFilterKeys(datas)).toEqual([
      { key: 'teile', kind: 'enum', values: ['1', '9', '10'] },
    ])
  })
})
