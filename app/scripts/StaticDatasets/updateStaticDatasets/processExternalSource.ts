import type { AppInstance } from '@/components/shared/utils/appInstances.const'
import { getStaticDatasetUrlForEnvironment } from '@/components/shared/utils/getStaticDatasetUrl'
import type { EnvironmentValues } from '@/server/envSchema'
import { createUpload, type StaticDatasetsApiConfig } from '../api'
import type { MetaData } from '../types'
import { green } from '../utils/log'

export async function processExternalSource(
  metaData: Extract<MetaData, { dataSourceType: 'external' }>,
  uploadSlug: string,
  regionSlugs: string[],
  regionAndDatasetFolder: string,
  api: StaticDatasetsApiConfig,
  appEnv: EnvironmentValues,
  instance: AppInstance,
) {
  const { externalSourceUrl, cacheTtlSeconds, mapRenderFormat } = metaData

  console.log(`  Saving external source upload to DB...`)
  await createUpload(api, {
    uploadSlug,
    regionSlugs,
    isPublic: metaData.public,
    hideDownloadLink: metaData.hideDownloadLink ?? false,
    configs: metaData.configs,
    styleGroups: metaData.styleGroups ?? null,
    mapRenderFormat,
    mapRenderUrl: getStaticDatasetUrlForEnvironment(uploadSlug, mapRenderFormat, appEnv, instance),
    pmtilesUrl:
      mapRenderFormat === 'pmtiles'
        ? getStaticDatasetUrlForEnvironment(uploadSlug, 'pmtiles', appEnv, instance)
        : null,
    geojsonUrl:
      mapRenderFormat === 'geojson'
        ? getStaticDatasetUrlForEnvironment(uploadSlug, 'geojson', appEnv, instance)
        : null,
    githubUrl: `https://github.com/FixMyBerlin/tilda-static-data/tree/main/geojson/${regionAndDatasetFolder}`,
    externalSourceUrl,
    cacheTtlSeconds,
    systemLayer: false,
    attributionHtml: metaData.attributionHtml,
    dataSourceMarkdown: metaData.dataSourceMarkdown ?? null,
    dataUpdatedNote: metaData.dataUpdatedNote ?? null,
    licence: metaData.licence ?? null,
    licenceOsmCompatible: metaData.licenceOsmCompatible ?? null,
  })

  green('  OK')
}
