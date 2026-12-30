import { describe, expect, test } from 'vitest'
import { AnimationSearchSchema } from './getAnimationData.server'

const isValid = (search: Record<string, string>) =>
  AnimationSearchSchema.safeParse({ dataset: 'bikelanes', ...search }).success

describe('AnimationSearchSchema', () => {
  test('reads a circle as lng, lat, radius', () => {
    const search = AnimationSearchSchema.parse({ dataset: 'todos', circle: '13.4,52.5,900' })
    expect(search.circle).toEqual([13.4, 52.5, 900])
  })

  test('needs exactly one area', () => {
    expect(isValid({ relation: '62422' })).toBe(true)
    expect(isValid({})).toBe(false)
    expect(isValid({ relation: '62422', circle: '13.4,52.5,900' })).toBe(false)
  })

  test('refuses broken and oversized areas', () => {
    expect(isValid({ relation: '' })).toBe(false)
    expect(isValid({ circle: '13.4,52.5' })).toBe(false)
    expect(isValid({ circle: '13.4,abc,900' })).toBe(false)
    expect(isValid({ circle: ',,900' })).toBe(false)
    expect(isValid({ circle: '13.4,52.5,900000' })).toBe(false)
  })
})
