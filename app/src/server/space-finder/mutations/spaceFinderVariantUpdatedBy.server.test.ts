import { beforeEach, describe, expect, test, vi } from 'vitest'

// Every write that counts as working on a variant sets `updatedById`: the Flächenfinder opens the
// variant the current user changed last (`latestSpaceFinderVariantId`).

const { db } = vi.hoisted(() => ({
  db: {
    $executeRaw: vi.fn(),
    spaceFinderVariant: {
      count: vi.fn(),
      create: vi.fn(),
      findFirstOrThrow: vi.fn(),
      update: vi.fn(),
    },
    spaceFinderArea: { findFirstOrThrow: vi.fn() },
    spaceFinderJob: { create: vi.fn() },
  },
}))

vi.mock('@/server/db.server', () => ({ default: db }))
vi.mock('@/server/audit/auditContext.server', () => ({
  memberFormAuditContext: vi.fn(),
  runWithAuditContextAsync: (_ctx: unknown, fn: () => unknown) => fn(),
}))
vi.mock('../authorizeSpaceFinderRegion.server', () => ({
  authorizeSpaceFinderArea: vi.fn(async () => ({ userId: 'u1' })),
  authorizeSpaceFinderVariant: vi.fn(async () => ({ userId: 'u1' })),
}))
vi.mock('../runStaleness.server', () => ({
  markRunsStaleForVariant: vi.fn(),
  markRunsFreshForVariant: vi.fn(),
}))

import { createSpaceFinderVariant } from './createSpaceFinderVariant.server'
import { duplicateSpaceFinderVariant } from './duplicateSpaceFinderVariant.server'
import { runSpaceFinderVariant } from './runSpaceFinderVariant.server'
import { updateSpaceFinderVariant } from './updateSpaceFinderVariant.server'

const headers = new Headers()

beforeEach(() => {
  vi.clearAllMocks()
  db.spaceFinderVariant.create.mockResolvedValue({ id: 7, areaId: 3 })
  db.spaceFinderVariant.update.mockResolvedValue({ id: 5, areaId: 3 })
  db.spaceFinderVariant.count.mockResolvedValue(1)
  db.spaceFinderArea.findFirstOrThrow.mockResolvedValue({ userDatasets: [], areaSizeM2: null })
  db.spaceFinderJob.create.mockResolvedValue({ id: 11, status: 'QUEUED', variantId: 5 })
})

describe('updatedById on Flächenfinder variants', () => {
  test('starting a run marks the variant as changed by the caller', async () => {
    await runSpaceFinderVariant({ variantId: 5 }, headers)
    expect(db.spaceFinderVariant.update).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { updatedById: 'u1' },
    })
    expect(db.spaceFinderJob.create).toHaveBeenCalled()
  })

  test('saving a variant sets updatedById', async () => {
    db.spaceFinderVariant.findFirstOrThrow.mockResolvedValue({
      factorConfig: {},
      area: {},
      runs: [],
    })
    await updateSpaceFinderVariant({ variantId: 5, title: 'Neu' }, headers)
    expect(db.spaceFinderVariant.update.mock.calls[0]![0].data).toMatchObject({
      updatedById: 'u1',
      title: 'Neu',
    })
  })

  test('creating and duplicating a variant set updatedById', async () => {
    await createSpaceFinderVariant({ areaId: 3 }, headers)
    db.spaceFinderVariant.findFirstOrThrow.mockResolvedValue({
      areaId: 3,
      title: 'A',
      factorConfig: {},
    })
    await duplicateSpaceFinderVariant({ variantId: 5 }, headers)
    for (const [args] of db.spaceFinderVariant.create.mock.calls) {
      expect(args.data).toMatchObject({ createdById: 'u1', updatedById: 'u1' })
    }
    expect(db.spaceFinderVariant.create).toHaveBeenCalledTimes(2)
  })
})
