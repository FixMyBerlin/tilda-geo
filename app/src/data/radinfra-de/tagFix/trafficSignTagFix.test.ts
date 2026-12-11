import { describe, expect, test } from 'vitest'
import { trafficSignSetTags } from './trafficSignTagFix'

describe('trafficSignSetTags', () => {
  test('sets the corrected value of each tag', () => {
    expect(
      trafficSignSetTags({
        traffic_sign: 'DE:239;DE:1022-10',
        'traffic_sign:forward': 'DE:244.1;,1020-30',
        'traffic_sign:backward': '237',
      }),
    ).toEqual({
      traffic_sign: 'DE:239,1022-10',
      'traffic_sign:forward': 'DE:244.1,1020-30',
      'traffic_sign:backward': 'DE:237',
    })
  })

  test('leaves out tags that are fine', () => {
    expect(
      trafficSignSetTags({ traffic_sign: 'DE:205;215', 'traffic_sign:forward': 'none' }),
    ).toEqual({})
  })

  test('keeps every value when a sign appears twice', () => {
    expect(
      trafficSignSetTags({
        traffic_sign: 'DE:437[Heinrich-Schicht-Straße];DE:437[Bockhackerstraße]',
      }),
    ).toEqual({ traffic_sign: 'DE:437[Heinrich-Schicht-Straße];437[Bockhackerstraße]' })
  })

  test('no suggestion for values with tag brackets or control characters', () => {
    expect(trafficSignSetTags({ traffic_sign: 'DE:437[<b>x</b>];DE:240' })).toEqual({})
    expect(trafficSignSetTags({ traffic_sign: 'DE:239;DE:1022-10\u0007' })).toEqual({})
  })

  test('does not apply changes a person should confirm', () => {
    expect(trafficSignSetTags({ traffic_sign: 'DE:274[30]' })).toEqual({})
  })
})
