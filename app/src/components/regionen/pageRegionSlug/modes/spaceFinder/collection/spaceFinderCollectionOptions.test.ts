import { describe, expect, test } from 'vitest'
import {
  latestSpaceFinderVariantId,
  type SpaceFinderAreasRow,
  sortedSpaceFinderAreas,
  spaceFinderActiveSelection,
  spaceFinderSelectedVariant,
  spaceFinderRunNeedsRerun,
  spaceFinderVariantIdToPrime,
  spaceFinderVariantStatus,
} from './spaceFinderCollectionOptions'

const area = (overrides: Partial<SpaceFinderAreasRow>) =>
  ({
    id: 1,
    title: 'Gebiet',
    createdAt: new Date('2026-01-01'),
    variants: [],
    ...overrides,
  }) as SpaceFinderAreasRow

const variant = (
  id: number,
  title = 'Variante',
  updatedAt = new Date('2026-03-01'),
  updatedByCurrentUser = false,
) =>
  ({ id, title, currentRunId: null, jobs: [], runs: [], updatedAt, updatedByCurrentUser }) as never

// Variant 10 was changed by the current user, 20 last by someone else.
const areas = [
  area({
    id: 2,
    title: 'Neu',
    createdAt: new Date('2026-02-01'),
    variants: [variant(20, 'Variante', new Date('2026-03-03'))],
  }),
  area({
    id: 1,
    title: 'Alt',
    createdAt: new Date('2026-01-01'),
    variants: [
      variant(10, 'Standard', new Date('2026-03-01'), true),
      variant(11, 'B', new Date('2026-03-02')),
    ],
  }),
]

describe('sortedSpaceFinderAreas', () => {
  test('orders areas oldest first regardless of input order', () => {
    expect(sortedSpaceFinderAreas(areas).map((a) => a.id)).toEqual([1, 2])
  })
})

describe('latestSpaceFinderVariantId', () => {
  test('picks the variant the current user changed last, even if others changed one later', () => {
    expect(latestSpaceFinderVariantId(areas)).toBe(10)
  })

  test('without own changes picks the variant anyone changed last', () => {
    const others = areas.map((a) => ({
      ...a,
      variants: a.variants.map((v) => ({ ...v, updatedByCurrentUser: false })),
    }))
    expect(latestSpaceFinderVariantId(others)).toBe(20)
  })

  test('skips areas without variants', () => {
    expect(latestSpaceFinderVariantId([area({ id: 1, variants: [] }), areas[0]!])).toBe(20)
  })

  test('returns undefined without any variant', () => {
    expect(latestSpaceFinderVariantId([area({ variants: [] })])).toBeUndefined()
  })
})

describe('spaceFinderSelectedVariant', () => {
  test('resolves a variant id to its area', () => {
    expect(spaceFinderSelectedVariant(areas, 11)).toEqual({
      areaId: 1,
      areaTitle: 'Alt',
      variantId: 11,
      variantTitle: 'B',
      variantCount: 2,
    })
  })

  test('returns undefined for unknown or missing ids', () => {
    expect(spaceFinderSelectedVariant(areas, 99)).toBeUndefined()
    expect(spaceFinderSelectedVariant(areas, undefined)).toBeUndefined()
  })
})

describe('spaceFinderActiveSelection', () => {
  test('uses list titles until the variant detail is loaded', () => {
    const selection = spaceFinderActiveSelection(areas, 11, undefined)
    expect(selection?.areaTitle).toBe('Alt')
    expect(selection?.variantTitle).toBe('B')
    expect(selection?.area.id).toBe(1)
  })

  test('prefers the loaded variant titles', () => {
    const selection = spaceFinderActiveSelection(areas, 11, {
      id: 11,
      title: 'Neu benannt',
      area: { id: 1, title: 'Gebiet neu' },
    })
    expect(selection?.areaTitle).toBe('Gebiet neu')
    expect(selection?.variantTitle).toBe('Neu benannt')
  })

  test('ignores a detail that belongs to another variant', () => {
    const selection = spaceFinderActiveSelection(areas, 11, {
      id: 10,
      title: 'Andere',
      area: { id: 1, title: 'Andere Gebiet' },
    })
    expect(selection?.variantTitle).toBe('B')
  })
})

describe('spaceFinderVariantIdToPrime', () => {
  test('keeps a key that still exists', () => {
    expect(spaceFinderVariantIdToPrime(areas, 11)).toBe(11)
  })

  test('falls back to the latest variant when the key is missing or deleted', () => {
    expect(spaceFinderVariantIdToPrime(areas, undefined)).toBe(10)
    expect(spaceFinderVariantIdToPrime(areas, 99)).toBe(10)
  })
})

describe('spaceFinderVariantStatus', () => {
  const base = { currentRunId: null, jobs: [], runs: [] }

  test('running beats everything else', () => {
    expect(
      spaceFinderVariantStatus({
        ...base,
        currentRunId: 1,
        jobs: [{ status: 'RUNNING' }],
      } as never),
    ).toBe('running')
  })

  test('stale complete run', () => {
    expect(
      spaceFinderVariantStatus({
        ...base,
        currentRunId: 1,
        runs: [{ status: 'COMPLETE', stale: true }],
      } as never),
    ).toBe('stale')
  })

  test('complete and not calculated', () => {
    expect(spaceFinderVariantStatus({ ...base, currentRunId: 1 } as never)).toBe('complete')
    expect(spaceFinderVariantStatus(base as never)).toBe('none')
  })

  test('live drift marks a finished run stale before the stored flag', () => {
    expect(
      spaceFinderVariantStatus(
        { ...base, currentRunId: 1, runs: [{ status: 'COMPLETE', stale: false }] } as never,
        { outdated: true },
      ),
    ).toBe('stale')
  })

  test('a variant that never ran is not stale', () => {
    expect(spaceFinderVariantStatus(base as never, { outdated: true })).toBe('none')
  })
})

describe('spaceFinderRunNeedsRerun', () => {
  test('a finished or failed attempt is a rerun', () => {
    expect(spaceFinderRunNeedsRerun('complete')).toBe(true)
    expect(spaceFinderRunNeedsRerun('stale')).toBe(true)
    expect(spaceFinderRunNeedsRerun('none', 'FAILED')).toBe(true)
    expect(spaceFinderRunNeedsRerun('none')).toBe(false)
  })
})
