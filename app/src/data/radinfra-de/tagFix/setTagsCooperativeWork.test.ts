import { describe, expect, test } from 'vitest'
import { setTagsCooperativeWork } from './setTagsCooperativeWork'

describe('setTagsCooperativeWork', () => {
  test('sets the tags on the element', () => {
    expect(setTagsCooperativeWork('way/1', { traffic_sign: 'DE:239,1022-10' })).toEqual({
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

  test('no cooperative work without tags', () => {
    expect(setTagsCooperativeWork('way/1', {})).toBeUndefined()
  })
})
