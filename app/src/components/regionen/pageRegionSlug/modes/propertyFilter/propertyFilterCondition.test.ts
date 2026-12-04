import { describe, expect, test } from 'vitest'
import {
  compactPropertyFilterConditions,
  matchesPropertyFilterConditions,
  propertyFilterConditionSummary,
  valuesCondition,
} from './propertyFilterCondition'

describe('matchesPropertyFilterConditions', () => {
  const data = { prioritaet: '2', laenge_m: '507.6', name: 'Säntisstraße' }

  test('no conditions match everything', () => {
    expect(matchesPropertyFilterConditions(data, undefined)).toBe(true)
    expect(matchesPropertyFilterConditions(undefined, {})).toBe(true)
  })

  test('values are alternatives, keys must all match', () => {
    expect(matchesPropertyFilterConditions(data, { prioritaet: ['1', '2'] })).toBe(true)
    expect(matchesPropertyFilterConditions(data, { prioritaet: '3' })).toBe(false)
    expect(
      matchesPropertyFilterConditions(data, { prioritaet: ['2'], laenge_m: { max: 100 } }),
    ).toBe(false)
  })

  test('a missing property matches the empty value', () => {
    expect(matchesPropertyFilterConditions(data, { typ: [''] })).toBe(true)
    expect(matchesPropertyFilterConditions(data, { typ: ['a'] })).toBe(false)
  })

  test('number ranges include their ends and skip non-numbers', () => {
    expect(matchesPropertyFilterConditions(data, { laenge_m: { min: 507.6 } })).toBe(true)
    expect(matchesPropertyFilterConditions(data, { laenge_m: { min: 100, max: 500 } })).toBe(false)
    expect(matchesPropertyFilterConditions(data, { name: { min: 0 } })).toBe(false)
  })

  test('text search ignores case', () => {
    expect(matchesPropertyFilterConditions(data, { name: { q: 'SÄNTIS' } })).toBe(true)
  })
})

describe('propertyFilterConditionSummary', () => {
  test('values, ranges and text read like the map filter', () => {
    expect(propertyFilterConditionSummary(undefined)).toBe('Alle')
    expect(propertyFilterConditionSummary(['', '2'])).toBe('Ohne Angabe, 2')
    expect(propertyFilterConditionSummary({ min: 1.5, max: 3 })).toBe('1,5 – 3')
    expect(propertyFilterConditionSummary({ min: 2 })).toBe('ab 2')
    expect(propertyFilterConditionSummary({ max: 5 })).toBe('bis 5')
    expect(propertyFilterConditionSummary({ q: ' haupt ' })).toBe('enthält „haupt“')
  })
})

describe('condition helpers', () => {
  test('one value is a plain string, none is undefined', () => {
    expect(valuesCondition(['a'])).toBe('a')
    expect(valuesCondition(['a', 'b'])).toEqual(['a', 'b'])
    expect(valuesCondition([])).toBeUndefined()
  })

  test('compact drops empty conditions', () => {
    expect(compactPropertyFilterConditions({ a: [], b: {}, c: { q: ' ' }, d: 'x' })).toEqual({
      d: 'x',
    })
    expect(compactPropertyFilterConditions({ a: [] })).toBeUndefined()
  })
})
