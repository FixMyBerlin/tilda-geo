import { z } from 'zod'
import { runWithAuditContextAsync } from '@/server/audit/auditContext.server'
import { type MemberCaller, memberAuditContext } from '@/server/auth/memberCaller.server'
import db from '@/server/db.server'
import { authorizeSpaceFinderVariant } from '../authorizeSpaceFinderRegion.server'
import { VariantIdInput } from '../schemas'

export async function runSpaceFinderVariant(
  data: z.infer<typeof VariantIdInput>,
  caller: MemberCaller,
) {
  const session = await authorizeSpaceFinderVariant(caller, data.variantId)
  const job = await runWithAuditContextAsync(
    memberAuditContext(caller, session.userId),
    async () => {
      // Starting a run counts as working on the variant (start selection in the Flächenfinder).
      await db.spaceFinderVariant.update({
        where: { id: data.variantId },
        data: { updatedById: session.userId },
      })
      return db.spaceFinderJob.create({
        data: { variantId: data.variantId, status: 'QUEUED' },
        select: { id: true, status: true, variantId: true },
      })
    },
  )
  await db.$executeRaw`SELECT pg_notify('space_finder_jobs', ${String(job.id)})`
  return { id: job.id, status: job.status }
}
