import { describe, expect, test } from 'vitest'
import { deriveMapFilter } from './deriveMapFilter'

const features = (key: string, values: unknown[]) => ({
  features: values.map((value) => ({ properties: { [key]: value } })),
})

const rangeOf = (data: ReturnType<typeof features>) => {
  const [entry] = deriveMapFilter(data, { keys: ['n'] }).keys
  return entry?.kind === 'number' ? entry.range : undefined
}

describe('deriveMapFilter()', () => {
  test('a property with few distinct values is an enum with its sorted values', () => {
    const result = deriveMapFilter(features('Bezirk', ['Pankow', 'Mitte', 'Pankow', 'Mitte']), {
      keys: ['Bezirk'],
    })
    expect(result).toEqual({ keys: [{ key: 'Bezirk', kind: 'enum', values: ['Mitte', 'Pankow'] }] })
  })

  test('empty values and missing properties are not values', () => {
    const result = deriveMapFilter(
      {
        features: [
          { properties: { a: 'x' } },
          { properties: { a: '' } },
          { properties: { a: '  ' } },
          {},
        ],
      },
      { keys: ['a'] },
    )
    expect(result.keys[0]).toEqual({ key: 'a', kind: 'enum', values: ['x'] })
  })

  test('a list property offers its distinct items, split at ";" and trimmed', () => {
    const result = deriveMapFilter(
      features('routen', [
        'Berlin-Dresden; Spreeradweg',
        'Spreeradweg',
        ' Spree ;; Berlin-Dresden',
      ]),
      { keys: [{ key: 'routen', kind: 'list' }] },
    )
    expect(result.keys[0]).toEqual({
      key: 'routen',
      kind: 'list',
      values: ['Berlin-Dresden', 'Spree', 'Spreeradweg'],
    })
  })

  test('a list value with more than one space or a tab next to ";" fails', () => {
    for (const value of ['a;  b', 'a\t; b', '  a']) {
      expect(() =>
        deriveMapFilter(features('routen', [value]), { keys: [{ key: 'routen', kind: 'list' }] }),
      ).toThrow('at most one space')
    }
  })

  test('more than 30 distinct values are a text', () => {
    const names = Array.from({ length: 31 }, (_, index) => `name ${index}`)
    expect(deriveMapFilter(features('name', names), { keys: ['name'] }).keys[0]).toEqual({
      key: 'name',
      kind: 'text',
    })
    expect(
      deriveMapFilter(features('name', names.slice(1)), { keys: ['name'] }).keys[0]?.kind,
    ).toBe('enum')
  })

  test('numbers stored as strings are a number with min, max and step', () => {
    const result = deriveMapFilter(features('n', ['4.0', '6.0', 1, '348.0', '12.0']), {
      keys: ['n'],
    })
    expect(result.keys[0]).toEqual({
      key: 'n',
      kind: 'number',
      range: { min: 1, max: 348, step: 1 },
    })
  })

  test('one value that is no number makes the property an enum or a text, not a number', () => {
    expect(deriveMapFilter(features('n', ['4.0', '-']), { keys: ['n'] }).keys[0]?.kind).toBe('enum')
  })

  test('the step grows with the span of whole numbers and follows the decimals of the others', () => {
    expect(rangeOf(features('n', [0, 25_000]))).toEqual({
      min: 0,
      max: 25_000,
      step: 200,
    })
    expect(rangeOf(features('n', [0.5, 3.2]))).toEqual({
      min: 0.5,
      max: 3.2,
      step: 0.05,
    })
  })

  test('a single value still gives a track', () => {
    expect(rangeOf(features('n', [7, 7]))).toEqual({
      min: 7,
      max: 8,
      step: 1,
    })
  })

  test('the overrides win over what the data says', () => {
    const data = features('year', [2020, 2021, 2022])
    expect(deriveMapFilter(data, { keys: [{ key: 'year', kind: 'enum' }] }).keys[0]).toEqual({
      key: 'year',
      kind: 'enum',
      values: ['2020', '2021', '2022'],
    })
    expect(
      deriveMapFilter(data, { keys: [{ key: 'year', min: 2000, max: 2030, step: 5 }] }).keys[0],
    ).toEqual({ key: 'year', kind: 'number', range: { min: 2000, max: 2030, step: 5 } })
    expect(deriveMapFilter(data, { keys: [{ key: 'year', kind: 'text' }] }).keys[0]).toEqual({
      key: 'year',
      kind: 'text',
    })
  })

  test('keeps the order of the keys', () => {
    const data = { features: [{ properties: { a: 'x', b: 'y' } }] }
    expect(deriveMapFilter(data, { keys: ['b', 'a'] }).keys.map(({ key }) => key)).toEqual([
      'b',
      'a',
    ])
  })

  test('an id list stores no values', () => {
    const ids = { key: 'objectids', kind: 'ids' } as const
    const data = features('objectids', ['1;557'])
    expect(deriveMapFilter(data, { keys: [ids] })).toEqual({ keys: [ids] })
  })

  test('a property no feature has, a number without numbers and a key twice throw', () => {
    expect(() => deriveMapFilter(features('a', ['x']), { keys: ['typo'] })).toThrow('"typo"')
    expect(() =>
      deriveMapFilter(features('a', ['x']), { keys: [{ key: 'a', kind: 'number' }] }),
    ).toThrow('is a number')
    expect(() => deriveMapFilter(features('a', ['x']), { keys: ['a', 'a'] })).toThrow('twice')
  })
})
