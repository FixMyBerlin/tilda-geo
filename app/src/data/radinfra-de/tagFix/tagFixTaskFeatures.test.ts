import { describe, expect, test } from 'vitest'
import { tagFixTaskFeatures } from './tagFixTaskFeatures'
import { trafficSignSetTags } from './trafficSignTagFix'

const feature = (id: string) => ({
  type: 'Feature' as const,
  id,
  geometry: { type: 'Point' as const, coordinates: [13.4, 52.5] },
  properties: { osmIdentifier: id },
})

describe('tagFixTaskFeatures()', () => {
  test('keeps only tasks with a suggestion and adds the tag fix', () => {
    const rawTags = new Map([
      ['way/1', { traffic_sign: 'DE:239;DE:1022-10' }],
      ['way/2', { traffic_sign: 'DE:274[30]' }],
    ])
    const result = tagFixTaskFeatures(
      [feature('way/1'), feature('way/2'), feature('way/3')],
      rawTags,
      trafficSignSetTags,
    )

    expect(result).toEqual([
      {
        ...feature('way/1'),
        cooperativeWork: {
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
        },
      },
    ])
  })
})
