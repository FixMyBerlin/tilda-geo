import { z } from 'zod'
import { type MemberCaller, requireMemberSession } from '@/server/auth/memberCaller.server'
import db from '@/server/db.server'
import { getRegionIdBySlug } from '@/server/regions/queries/getRegionIdBySlug.server'
import { authorizeSpaceFinderRegion } from '../authorizeSpaceFinderRegion.server'
import { RegionSlugInput } from '../schemas'

export async function getSpaceFinderAreas(
  data: z.infer<typeof RegionSlugInput>,
  caller: MemberCaller,
) {
  const session = await requireMemberSession(caller)
  await authorizeSpaceFinderRegion(session, data.regionSlug)
  const regionId = await getRegionIdBySlug(data.regionSlug)
  const areas = await db.spaceFinderArea.findMany({
    where: { regionId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      inputUpdatedAt: true,
      createdAt: true,
      updatedAt: true,
      createdBy: { select: { id: true, osmName: true } },
      variants: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          title: true,
          currentRunId: true,
          createdAt: true,
          updatedAt: true,
          createdBy: { select: { id: true, osmName: true } },
          updatedById: true,
          jobs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true },
          },
          runs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { hexCount: true, stale: true, status: true, createdAt: true },
          },
        },
      },
    },
  })
  // Start selection: the variant the caller worked on last (`latestSpaceFinderVariantId`).
  return areas.map((area) => ({
    ...area,
    variants: area.variants.map(({ updatedById, ...variant }) => ({
      ...variant,
      updatedByCurrentUser: updatedById === session.userId,
    })),
  }))
}
