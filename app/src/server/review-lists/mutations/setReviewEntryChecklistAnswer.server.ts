import { z } from 'zod'
import type { Prisma } from '@/prisma/generated/client'
import { runWithAuditContextAsync } from '@/server/audit/auditContext.server'
import {
  type MemberCaller,
  memberAuditContext,
  requireMemberSession,
} from '@/server/auth/memberCaller.server'
import { authorizeRegionMemberByRegionSlug } from '@/server/authorization/authorizeRegionMember.server'
import db from '@/server/db.server'
import {
  parseReviewChecklist,
  ReviewChecklistAnswerValueSchema,
} from '@/shared/reviewLists/reviewChecklist'
import { assertEntryInRegion } from '../queries/assertListInRegion.server'

const Schema = z.object({
  regionSlug: z.string(),
  entryId: z.number(),
  itemId: z.string(),
  /** null removes the answer (back to "not checked yet"). */
  value: ReviewChecklistAnswerValueSchema.nullable(),
})

/** Answer one item of a review entry's checklist; the other answers stay as they are. */
export async function setReviewEntryChecklistAnswer(
  input: z.infer<typeof Schema>,
  caller: MemberCaller,
) {
  const session = await requireMemberSession(caller)
  const { regionSlug, entryId, itemId, value } = Schema.parse(input)

  await authorizeRegionMemberByRegionSlug(session, regionSlug)
  await assertEntryInRegion(entryId, regionSlug)

  return runWithAuditContextAsync(memberAuditContext(caller, session.userId), () =>
    db.$transaction(async (tx) => {
      // Lock the row: two people answering different items at once must not overwrite each other.
      await tx.$queryRaw`SELECT 1 FROM "prisma"."ReviewEntry" WHERE "id" = ${entryId} FOR UPDATE`
      const entry = await tx.reviewEntry.findUniqueOrThrow({
        where: { id: entryId },
        select: { checklist: true },
      })
      const checklist = parseReviewChecklist(entry.checklist)
      if (!checklist) throw new Error('Dieser Eintrag hat keine Prüfkriterien.')
      if (!checklist.items.some((item) => item.id === itemId)) {
        throw new Error('Dieses Prüfkriterium gibt es bei diesem Eintrag nicht.')
      }

      const { [itemId]: _previous, ...answers } = checklist.answers
      if (value) answers[itemId] = { value, userId: session.userId, at: new Date().toISOString() }

      return tx.reviewEntry.update({
        where: { id: entryId },
        data: {
          updatedById: session.userId,
          checklist: { ...checklist, answers } as Prisma.InputJsonValue,
        },
        select: { id: true, checklist: true },
      })
    }),
  )
}
