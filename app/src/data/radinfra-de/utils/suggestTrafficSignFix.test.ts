import { describe, expect, test } from 'vitest'
import { suggestTrafficSignFix, trafficSignTagFix } from './suggestTrafficSignFix'

describe('suggestTrafficSignFix', () => {
  test('removes an empty sign', () => {
    expect(suggestTrafficSignFix('DE:244.1;,1020-30')).toBe('DE:244.1,1020-30')
  })

  test('moves a supplementary sign behind a comma', () => {
    expect(suggestTrafficSignFix('DE:239;DE:1022-10')).toBe('DE:239,1022-10')
  })

  test('adds the missing country prefix', () => {
    expect(suggestTrafficSignFix('237')).toBe('DE:237')
  })

  test('no suggestion for a value that is already canonical', () => {
    expect(suggestTrafficSignFix('DE:205;215')).toBeUndefined()
    expect(suggestTrafficSignFix('none')).toBeUndefined()
  })

  test('no suggestion for missing values', () => {
    expect(suggestTrafficSignFix(undefined)).toBeUndefined()
    expect(suggestTrafficSignFix('')).toBeUndefined()
  })

  test('no suggestion when the converter loses a bracket value', () => {
    expect(
      suggestTrafficSignFix('DE:437[Heinrich-Schicht-Straße];437[Bockhackerstraße]'),
    ).toBeUndefined()
  })
})

describe('trafficSignTagFix', () => {
  test('sets only the tags with a safe suggestion', () => {
    expect(
      trafficSignTagFix('way/1', {
        traffic_sign: 'DE:239;DE:1022-10',
        'traffic_sign:forward': 'DE:205;215',
        'traffic_sign:backward': 'DE:437[Heinrich-Schicht-Straße];437[Bockhackerstraße]',
      }),
    ).toEqual({
      meta: { version: 2, type: 1 },
      operations: [
        {
          operationType: 'modifyElement',
          data: {
            id: 'way/1',
            operations: [{ operation: 'setTags', data: { traffic_sign: 'DE:239,1022-10' } }],
          },
        },
      ],
    })
  })

  test('no tag fix without a safe suggestion', () => {
    expect(trafficSignTagFix('way/1', { traffic_sign: 'DE:205;215' })).toBeUndefined()
    expect(trafficSignTagFix('way/1', null)).toBeUndefined()
  })
})
