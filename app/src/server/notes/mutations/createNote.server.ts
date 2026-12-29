import { z } from 'zod'
import { runWithAuditContextAsync } from '@/server/audit/auditContext.server'
import {
  memberAuditContext,
  type MemberCaller,
  requireMemberSession,
} from '@/server/auth/memberCaller.server'
import { authorizeRegionMemberByRegionSlug } from '@/server/authorization/authorizeRegionMember.server'
import db from '@/server/db.server'
import { zodNoteMapView } from '../noteMapView'
import { assertFolderInRegion } from '../queries/assertFolderInRegion.server'
import { CreateNoteSchema } from '../schemas'

const Schema = CreateNoteSchema.extend({
  regionSlug: z.string(),
  folderId: z.number(),
  mapView: zodNoteMapView.optional(),
})

export async function createNote(input: z.infer<typeof Schema>, caller: MemberCaller) {
  const session = await requireMemberSession(caller)
  const parsed = Schema.parse(input)
  const { regionSlug, ...createData } = parsed

  await authorizeRegionMemberByRegionSlug(session, regionSlug)
  await assertFolderInRegion(createData.folderId, regionSlug)

  return runWithAuditContextAsync(memberAuditContext(caller, session.userId), () =>
    db.note.create({
      data: { ...createData, userId: session.userId },
    }),
  )
}
