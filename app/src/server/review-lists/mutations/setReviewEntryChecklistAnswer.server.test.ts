import { beforeEach, describe, expect, test, vi } from 'vitest'
import { UserRoleEnum } from '@/prisma/generated/enums'
import { createReviewChecklist } from '@/shared/reviewLists/reviewChecklist'

const { tx, requireAuth, authorizeRegionMemberByRegionSlug, assertEntryInRegion } = vi.hoisted(
  () => ({
    tx: {
      $queryRaw: vi.fn(),
      reviewEntry: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
    },
    requireAuth: vi.fn(),
    authorizeRegionMemberByRegionSlug: vi.fn(),
    assertEntryInRegion: vi.fn(),
  }),
)

vi.mock('@/server/db.server', () => ({
  default: { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) },
}))

vi.mock('@/server/auth/session.server', () => ({ requireAuth }))

vi.mock('@/server/authorization/authorizeRegionMember.server', () => ({
  authorizeRegionMemberByRegionSlug,
}))

vi.mock('../queries/assertListInRegion.server', () => ({ assertEntryInRegion }))

import { setReviewEntryChecklistAnswer } from './setReviewEntryChecklistAnswer.server'

const headers = new Headers()
const checklist = createReviewChecklist('mobilitaetspunkt')
const [first, second] = checklist.items
const otherAnswer = { value: 'NO' as const, userId: 'user-2', at: '2026-12-01T00:00:00.000Z' }

const writtenChecklist = () => tx.reviewEntry.update.mock.calls[0]![0].data.checklist

beforeEach(() => {
  vi.clearAllMocks()
  requireAuth.mockResolvedValue({
    userId: 'user-1',
    user: { id: 'user-1' },
    role: UserRoleEnum.ADMIN,
  })
  authorizeRegionMemberByRegionSlug.mockResolvedValue(undefined)
  assertEntryInRegion.mockResolvedValue(7)
  tx.$queryRaw.mockResolvedValue([])
  tx.reviewEntry.findUniqueOrThrow.mockResolvedValue({
    checklist: { ...checklist, answers: { [second!.id]: otherAnswer } },
  })
  tx.reviewEntry.update.mockResolvedValue({ id: 7 })
})

describe('setReviewEntryChecklistAnswer', () => {
  test('stores the answer with author and keeps the other answers', async () => {
    await setReviewEntryChecklistAnswer(
      { regionSlug: 'berlin', entryId: 7, itemId: first!.id, value: 'YES' },
      headers,
    )

    expect(tx.$queryRaw).toHaveBeenCalled()
    expect(writtenChecklist().answers).toEqual({
      [first!.id]: { value: 'YES', userId: 'user-1', at: expect.any(String) },
      [second!.id]: otherAnswer,
    })
    expect(tx.reviewEntry.update.mock.calls[0]![0].data.updatedById).toBe('user-1')
  })

  test('null removes the answer', async () => {
    await setReviewEntryChecklistAnswer(
      { regionSlug: 'berlin', entryId: 7, itemId: second!.id, value: null },
      headers,
    )

    expect(writtenChecklist().answers).toEqual({})
  })

  test('rejects an item the checklist does not have', async () => {
    await expect(
      setReviewEntryChecklistAnswer(
        { regionSlug: 'berlin', entryId: 7, itemId: 'unbekannt', value: 'YES' },
        headers,
      ),
    ).rejects.toThrow('Prüfkriterium')
    expect(tx.reviewEntry.update).not.toHaveBeenCalled()
  })

  test('rejects an entry without a checklist', async () => {
    tx.reviewEntry.findUniqueOrThrow.mockResolvedValue({ checklist: null })
    await expect(
      setReviewEntryChecklistAnswer(
        { regionSlug: 'berlin', entryId: 7, itemId: first!.id, value: 'YES' },
        headers,
      ),
    ).rejects.toThrow('keine Prüfkriterien')
  })

  test('checks membership before touching the entry', async () => {
    authorizeRegionMemberByRegionSlug.mockRejectedValue(new Error('no member'))
    await expect(
      setReviewEntryChecklistAnswer(
        { regionSlug: 'berlin', entryId: 7, itemId: first!.id, value: 'YES' },
        headers,
      ),
    ).rejects.toThrow('no member')
    expect(tx.reviewEntry.findUniqueOrThrow).not.toHaveBeenCalled()
  })
})
