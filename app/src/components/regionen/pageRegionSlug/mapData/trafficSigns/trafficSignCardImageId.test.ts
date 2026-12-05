import { describe, expect, test } from 'vitest'
import {
  isTrafficSignCardImageId,
  parseTrafficSignCardImageId,
  parseTrafficSignColumns,
  trafficSignCardImagePrefix,
} from './trafficSignCardImageId'

describe('parseTrafficSignCardImageId', () => {
  test('parses the columns JSON after the prefix', () => {
    const id = `${trafficSignCardImagePrefix}[{"d":135,"s":"DE:240,1022-10"},{"d":315,"s":"DE:239"}]`
    expect(parseTrafficSignCardImageId(id)).toEqual([
      { d: 135, s: 'DE:240,1022-10' },
      { d: 315, s: 'DE:239' },
    ])
  })

  test('keeps a column without direction', () => {
    const id = `${trafficSignCardImagePrefix}[{"d":null,"s":"DE:250"}]`
    expect(parseTrafficSignCardImageId(id)).toEqual([{ d: null, s: 'DE:250' }])
  })

  test('rejects ids without the prefix', () => {
    expect(parseTrafficSignCardImageId('null')).toBeUndefined()
    expect(parseTrafficSignCardImageId('[{"d":null,"s":"DE:250"}]')).toBeUndefined()
  })

  test('rejects payloads that are not a JSON array of columns', () => {
    const invalid = [
      '[{"d":',
      '[]',
      '{"d":null,"s":"DE:250"}',
      '[{"d":"135","s":"DE:250"}]',
      '[{"d":135}]',
      '[{"d":null,"s":42}]',
    ]
    for (const payload of invalid) {
      expect(parseTrafficSignCardImageId(`${trafficSignCardImagePrefix}${payload}`)).toBeUndefined()
    }
  })
})

describe('isTrafficSignCardImageId', () => {
  test('matches only the card prefix', () => {
    expect(isTrafficSignCardImageId(`${trafficSignCardImagePrefix}[]`)).toBe(true)
    expect(isTrafficSignCardImageId('traffic-sign-card')).toBe(false)
    expect(isTrafficSignCardImageId('debugStyleLayerSymbol')).toBe(false)
  })
})

describe('parseTrafficSignColumns', () => {
  test('parses the columns tag of a sign position', () => {
    expect(parseTrafficSignColumns('[{"d":null,"s":"DE:125"},{"d":135,"s":"DE:267"}]')).toEqual([
      { d: null, s: 'DE:125' },
      { d: 135, s: 'DE:267' },
    ])
  })

  test('returns undefined for a missing or broken value', () => {
    expect(parseTrafficSignColumns(undefined)).toBeUndefined()
    expect(parseTrafficSignColumns('not json')).toBeUndefined()
    expect(parseTrafficSignColumns('[]')).toBeUndefined()
  })
})
