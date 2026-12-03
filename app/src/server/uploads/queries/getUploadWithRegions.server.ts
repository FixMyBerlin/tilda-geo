import { staticDatasetFullName } from '@/components/regionen/pageRegionSlug/utils/staticDatasetFullName'
import { requireAdmin } from '@/server/auth/session.server'
import db from '@/server/db.server'
import { styleGroupOfLayerConfig } from '@/server/uploads/mapDatasetUploadStyleGroups'
import { GetUploadSchema } from '../schema'

export async function getUploadWithRegions(input: { slug: string }, headers: Headers) {
  await requireAdmin(headers)
  const { slug } = GetUploadSchema.parse(input)

  const upload = await db.mapDatasetUpload.findFirstOrThrow({
    where: { slug },
    include: {
      regions: { select: { id: true, slug: true } },
      // Layer-config rows power the admin detail "Ansichten" table.
      layerConfigs: { orderBy: [{ subId: 'asc' }, { id: 'asc' }] },
    },
  })

  const styleGroupName = (subId: string | null) => {
    const styleGroup = styleGroupOfLayerConfig(upload, subId)
    return styleGroup ? staticDatasetFullName(styleGroup) : null
  }

  return {
    ...upload,
    layerConfigs: upload.layerConfigs.map((layerConfig) => ({
      ...layerConfig,
      styleGroupName: styleGroupName(layerConfig.subId),
    })),
  }
}
