import { beforeEach, describe, expect, test, vi } from 'vitest'
import { AuthorizationError } from '@/server/auth/errors'
import { createReviewChecklist } from '@/shared/reviewLists/reviewChecklist'

// Guard + behavior test for the Flächenfinder take-over: authorization aborts before any write,
// duplicates are skipped, and a freshly created list does not stay behind when the insert fails.

const { db, authorizeSpaceFinderRegion, assertListInRegion, createReviewList } = vi.hoisted(() => ({
  db: {
    spaceFinderRun: { findUnique: vi.fn() },
    reviewEntry: { findMany: vi.fn(), createMany: vi.fn() },
    reviewList: { delete: vi.fn() },
    spaceFinderVariant: { updateMany: vi.fn() },
  },
  authorizeSpaceFinderRegion: vi.fn(),
  assertListInRegion: vi.fn(),
  createReviewList: vi.fn(),
}))

vi.mock('@/server/db.server', () => ({ default: db }))
vi.mock('@/server/auth/memberCaller.server', () => ({
  requireMemberSession: vi.fn(async () => ({ userId: 'u1' })),
  memberAuditContext: vi.fn(),
}))
vi.mock('@/server/audit/auditContext.server', () => ({
  runWithAuditContextAsync: (_ctx: unknown, fn: () => unknown) => fn(),
}))
vi.mock('@/server/space-finder/authorizeSpaceFinderRegion.server', () => ({
  authorizeSpaceFinderRegion,
}))
vi.mock('../queries/assertListInRegion.server', () => ({ assertListInRegion }))
vi.mock('./createReviewList.server', () => ({ createReviewList }))

import { createReviewEntriesFromSpaceFinder } from './createReviewEntriesFromSpaceFinder.server'

const headers = new Headers()
const hexagon = (h3Id: string) => ({
  h3Id,
  geometry: {
    type: 'Polygon' as const,
    coordinates: [
      [
        [13.4, 52.5],
        [13.41, 52.5],
        [13.41, 52.51],
        [13.4, 52.5],
      ],
    ],
  },
  properties: { mce_gesamtscore: 80, eignungsklasse: 'gut' },
})
const run = (overrides: Record<string, unknown> = {}) => ({
  status: 'COMPLETE',
  variant: {
    id: 5,
    title: 'Standard',
    area: { id: 3, title: 'Mitte', useCase: 'fahrradbox', region: { slug: 'berlin' } },
  },
  ...overrides,
})
const input = (
  target: { listId: number } | { newListName: string },
  candidates = [hexagon('a'), hexagon('b')],
) => ({
  regionSlug: 'berlin',
  runId: 9,
  checklistTemplateId: 'ueberdachte_abstellanlage' as const,
  target,
  candidates,
})

beforeEach(() => {
  vi.clearAllMocks()
  authorizeSpaceFinderRegion.mockResolvedValue(undefined)
  assertListInRegion.mockResolvedValue(1)
  db.spaceFinderRun.findUnique.mockResolvedValue(run())
  db.reviewEntry.findMany.mockResolvedValue([])
  db.reviewEntry.createMany.mockImplementation(async ({ data }: { data: unknown[] }) => ({
    count: data.length,
  }))
  createReviewList.mockResolvedValue({ id: 42, name: 'Neu' })
  db.reviewList.delete.mockResolvedValue({ id: 42 })
})

describe('createReviewEntriesFromSpaceFinder', () => {
  test('rejects before any lookup or write when the Flächenfinder authorization fails', async () => {
    authorizeSpaceFinderRegion.mockRejectedValue(new AuthorizationError('no'))
    await expect(createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)).rejects.toThrow(
      AuthorizationError,
    )
    expect(db.spaceFinderRun.findUnique).not.toHaveBeenCalled()
    expect(createReviewList).not.toHaveBeenCalled()
    expect(db.reviewEntry.createMany).not.toHaveBeenCalled()
  })

  test('rejects a run of another region', async () => {
    db.spaceFinderRun.findUnique.mockResolvedValue(
      run({
        variant: { id: 5, title: 'x', area: { id: 3, title: 'y', region: { slug: 'koeln' } } },
      }),
    )
    await expect(createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)).rejects.toThrow(
      'Region',
    )
    expect(db.reviewEntry.createMany).not.toHaveBeenCalled()
  })

  test('rejects a run that is not complete', async () => {
    db.spaceFinderRun.findUnique.mockResolvedValue(run({ status: 'RUNNING' }))
    await expect(createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)).rejects.toThrow(
      'abgeschlossen',
    )
  })

  test('rejects a list that is not in the region', async () => {
    assertListInRegion.mockRejectedValue(new AuthorizationError('not in region'))
    await expect(createReviewEntriesFromSpaceFinder(input({ listId: 7 }), headers)).rejects.toThrow(
      AuthorizationError,
    )
    expect(db.reviewEntry.createMany).not.toHaveBeenCalled()
  })

  test('creates SPACE_FINDER entries with a readable snapshot and the origin in sourceMeta', async () => {
    const result = await createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)
    expect(result).toEqual({ listId: 1, createdCount: 2, skippedCount: 0 })
    const { data } = db.reviewEntry.createMany.mock.calls[0]![0]
    expect(data).toHaveLength(2)
    expect(data[0]).toMatchObject({
      listId: 1,
      source: 'SPACE_FINDER',
      importId: 'flaechenfinder:a',
      geometryType: 'POLYGON',
      properties: expect.objectContaining({
        Gesamtscore: '80',
        Planungsgebiet: 'Mitte',
        Anwendungsfall: 'Überdachte Fahrradabstellanlage',
      }),
      checklist: createReviewChecklist('ueberdachte_abstellanlage'),
      sourceMeta: expect.objectContaining({ areaId: 3, variantId: 5, runId: 9, h3Id: 'a' }),
    })
  })

  test('marks the variant as last changed by the caller', async () => {
    await createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)
    expect(db.spaceFinderVariant.updateMany).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { updatedById: 'u1' },
    })
  })

  test('without a measure the entries get no checklist and no Anwendungsfall', async () => {
    await createReviewEntriesFromSpaceFinder(
      { ...input({ listId: 1 }), checklistTemplateId: null },
      headers,
    )
    const { data } = db.reviewEntry.createMany.mock.calls[0]![0]
    expect(data[0].checklist).toBeUndefined()
    expect(data[0].properties).not.toHaveProperty('Anwendungsfall')
  })

  test('skips candidates already in the list and reports them', async () => {
    db.reviewEntry.findMany.mockResolvedValue([{ importId: 'flaechenfinder:a' }])
    const result = await createReviewEntriesFromSpaceFinder(input({ listId: 1 }), headers)
    expect(result).toEqual({ listId: 1, createdCount: 1, skippedCount: 1 })
    const { data } = db.reviewEntry.createMany.mock.calls[0]![0]
    expect(data.map((e: { importId: string }) => e.importId)).toEqual(['flaechenfinder:b'])
  })

  test('creates a new list and imports into it', async () => {
    const result = await createReviewEntriesFromSpaceFinder(input({ newListName: 'Neu' }), headers)
    expect(createReviewList).toHaveBeenCalledWith({ regionSlug: 'berlin', name: 'Neu' }, headers)
    expect(result.listId).toBe(42)
    expect(db.reviewEntry.findMany).not.toHaveBeenCalled()
  })

  test('removes a newly created list again when the insert fails', async () => {
    db.reviewEntry.createMany.mockRejectedValue(new Error('db down'))
    await expect(
      createReviewEntriesFromSpaceFinder(input({ newListName: 'Neu' }), headers),
    ).rejects.toThrow('db down')
    expect(db.reviewList.delete).toHaveBeenCalledWith({ where: { id: 42 } })
  })

  test('does not write a new list when the candidates are invalid', async () => {
    const broken = {
      ...hexagon('a'),
      geometry: { type: 'Polygon' as const, coordinates: [['x']] as unknown as number[][][] },
    }
    await expect(
      createReviewEntriesFromSpaceFinder(input({ newListName: 'Neu' }, [broken]), headers),
    ).rejects.toThrow()
    expect(createReviewList).not.toHaveBeenCalled()
  })
})
