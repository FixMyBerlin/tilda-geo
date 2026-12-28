// We use bun.sh to run this file
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { select } from '@clack/prompts'
import slugify from 'slugify'
import {
  documentedKeysMigrationGuide,
  usesDocumentedKeys,
} from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/inspectorRows/legacyDocumentedKeys'
import { type AppInstance, appInstanceNames } from '@/components/shared/utils/appInstances.const'
import { S3_UPLOAD_FOLDER_BY_APP_ENV } from '@/server/s3UploadEnvFolder.const'
import type { StaticDatasetMapFilter } from '@/server/uploads/mapDatasetUploadConfigs.schema'
import { legendFilterProblems } from '@/server/uploads/mapDatasetUploadLegendFilters'
import { styleGroupProblems } from '@/server/uploads/mapDatasetUploadStyleGroups'
import { getValidatedEnv, staticDatasetsS3CredentialsSchema } from '../shared/env'
import { getRegions } from './api'
import {
  buildStaticDatasetsApiConfig,
  STATIC_DATASETS_CLI_ENV_TO_APP,
  STATIC_DATASETS_CLI_ENVS,
  type StaticDatasetsCliEnv,
} from './staticDatasetsAppEnv.const'
import type { MetaData } from './types'
import { findGeojson } from './updateStaticDatasets/findGeojson'
import { ignoreFolder } from './updateStaticDatasets/ignoreFolder'
import { processExternalSource } from './updateStaticDatasets/processExternalSource'
import { processLocalSource } from './updateStaticDatasets/processLocalSource'
import { transformFile } from './updateStaticDatasets/transformFile'
import { import_ } from './utils/import_'
import { green, inverse, red, yellow } from './utils/log'

const isStaticDatasetsCliEnv = (value: string | undefined): value is StaticDatasetsCliEnv =>
  value !== undefined && (STATIC_DATASETS_CLI_ENVS as readonly string[]).includes(value)

const { values, positionals: _positionals } = parseArgs({
  args: Bun.argv,
  options: {
    env: { type: 'string' },
    instance: { type: 'string', default: 'tilda' },
    'keep-tmp': { type: 'boolean' },
    'folder-filter': { type: 'string' },
  },
  strict: true,
  allowPositionals: true,
})

let cliEnv: StaticDatasetsCliEnv
if (values.env) {
  if (!isStaticDatasetsCliEnv(values.env)) {
    red(
      `Invalid environment: ${values.env}. Must be one of: ${STATIC_DATASETS_CLI_ENVS.join(', ')}`,
    )
    process.exit(1)
  }
  cliEnv = values.env
} else {
  const selected = await select({
    message: 'Select environment:',
    options: STATIC_DATASETS_CLI_ENVS.map((value) => ({
      value,
      label: STATIC_DATASETS_CLI_ENV_TO_APP[value],
    })),
  })

  if (typeof selected !== 'string' || !isStaticDatasetsCliEnv(selected)) {
    red('No environment selected. Aborting.')
    process.exit(1)
  }
  cliEnv = selected
}

const isAppInstance = (value: string): value is AppInstance =>
  (appInstanceNames as readonly string[]).includes(value)
if (!isAppInstance(values.instance)) {
  red(`Invalid instance: ${values.instance}. Must be one of: ${appInstanceNames.join(', ')}`)
  process.exit(1)
}
const instance = values.instance

getValidatedEnv(staticDatasetsS3CredentialsSchema)

const appEnv = STATIC_DATASETS_CLI_ENV_TO_APP[cliEnv]
const api = buildStaticDatasetsApiConfig(appEnv, instance)

const geoJsonFolder = 'scripts/StaticDatasets/geojson'
export const tempFolder = 'scripts/StaticDatasets/_geojson_temp'
if (!fs.existsSync(tempFolder)) fs.mkdirSync(tempFolder, { recursive: true })

const regions = await getRegions(api)
const existingRegionSlugs = regions.map((region: { slug: string }) => region.slug)

const keepTemporaryFiles = !!values['keep-tmp']
const folderFilterTerm = values['folder-filter']

inverse('Starting update with settings', [
  {
    apiRootUrlFromTarget: api.apiRootUrl,
    s3UploadFolderFromTarget: S3_UPLOAD_FOLDER_BY_APP_ENV[appEnv],
    keepTemporaryFiles,
    folderFilterTerm,
  },
])

if (!fs.existsSync(geoJsonFolder)) {
  red(`folder "${geoJsonFolder}" does not exists. Please run "bun run static-datasets-link"?`)
  process.exit(1)
}

// Collect the file and folder data that we iterate over
const regionGroupFolderPaths = fs
  .readdirSync(geoJsonFolder)
  // Make sure we only select folders, no files
  .filter((item) => fs.statSync(path.join(geoJsonFolder, item)).isDirectory())

const datasetFileFolderData = regionGroupFolderPaths
  .flatMap((regionGroupFolder) => {
    const subFolders = fs.readdirSync(path.join(geoJsonFolder, regionGroupFolder))
    return subFolders.flatMap((datasetFolder) => {
      const targetFolder = path.join(geoJsonFolder, regionGroupFolder, datasetFolder)
      const regionAndDatasetFolder = `${regionGroupFolder}/${datasetFolder}`
      if (folderFilterTerm && !regionAndDatasetFolder.includes(folderFilterTerm)) return []
      if (!fs.statSync(targetFolder).isDirectory()) return []
      return [{ datasetFolderPath: targetFolder, regionFolder: regionGroupFolder, datasetFolder }]
    })
  })
  .filter(Boolean)
  .sort((a, b) => a.datasetFolderPath.localeCompare(b.datasetFolderPath))

// Track folders that failed so we can summarize at the end without scrolling
const failedFolders: { folder: string; error: string }[] = []
const foldersWithoutTileEncoding: string[] = []
let rejectedDocumentedKeys = false

for (const { datasetFolderPath, regionFolder, datasetFolder } of datasetFileFolderData) {
  const regionAndDatasetFolder = `${regionFolder}/${datasetFolder}`

  if (ignoreFolder(regionAndDatasetFolder)) {
    yellow(`Ignoring folder "${regionAndDatasetFolder}"`)
    continue
  } else {
    inverse(`Processing folder "${regionAndDatasetFolder}"...`)
  }

  try {
    // Guard invalid folder names (characters)
    const uploadSlug = slugify(datasetFolder.replaceAll('_', '-'))
    if (datasetFolder !== uploadSlug) {
      yellow(
        `  Folder name "${datasetFolder}" in ${regionAndDatasetFolder} is not a valid slug.
      \n  A valid slug would be "${uploadSlug}"`,
      )
      continue
    }

    // Get the `meta.js` data ready
    const metaData = await import_<MetaData>(datasetFolderPath, 'meta', 'data')
    if (metaData === null) {
      yellow(`  File 'meta.ts' is missing in folder ${datasetFolderPath}`)
      continue
    }

    if (usesDocumentedKeys(metaData.configs)) {
      rejectedDocumentedKeys = true
      throw new Error(
        'Not uploaded: `inspector.documentedKeys` is deprecated, use `inspector.rows`',
      )
    }

    // Create database entries dataset per region (from meta.ts)
    const regionSlugs: string[] = []
    for (const regionSlug of metaData.regions) {
      if (existingRegionSlugs.includes(regionSlug)) {
        regionSlugs.push(regionSlug)
      } else {
        yellow(`  region "${regionSlug}" (defined in meta.regions) does not exist.`)
      }
    }

    // Check if any layer has layout.visibility property
    for (const config of metaData.configs) {
      for (const layer of config.layers) {
        if (layer?.layout?.visibility) {
          red(
            `  layer "${layer.id}" has layout.visibility specified which is an error. Remove this property from the layer definition. Otherwise bugs come up like the layer does not show due to a hidden visibility.`,
          )
        }
      }
    }

    const styleGroupErrors = styleGroupProblems(
      'styleGroups' in metaData ? metaData.styleGroups : undefined,
      metaData.configs,
    )
    if (styleGroupErrors.length) {
      throw new Error(`Invalid styleGroups in meta.ts:\n    ${styleGroupErrors.join('\n    ')}`)
    }

    const checkLegendFilters = (mapFilter: StaticDatasetMapFilter | undefined) => {
      const problems = legendFilterProblems(metaData.configs, mapFilter)
      if (problems.length) {
        throw new Error(`Invalid legends in meta.ts:\n    ${problems.join('\n    ')}`)
      }
    }

    // Route to appropriate processor based on data source type
    switch (metaData.dataSourceType) {
      case 'external': {
        checkLegendFilters(undefined)
        await processExternalSource(
          metaData,
          uploadSlug,
          regionSlugs,
          regionAndDatasetFolder,
          api,
          appEnv,
          instance,
        )
        break
      }
      case 'local': {
        const geojsonFullFilename = findGeojson(datasetFolderPath)
        if (!geojsonFullFilename) {
          continue
        }
        const { outputFullFilename: transformedFilepath, mapFilter } = await transformFile(
          datasetFolderPath,
          geojsonFullFilename,
          tempFolder,
          {
            geojsonPrevalidated:
              'geojsonPrevalidated' in metaData && metaData.geojsonPrevalidated === true,
            featureIdKeys: 'featureIdKeys' in metaData ? metaData.featureIdKeys : undefined,
            mapFilter: 'mapFilter' in metaData ? metaData.mapFilter : undefined,
          },
        )
        checkLegendFilters(mapFilter)
        await processLocalSource(
          metaData,
          mapFilter,
          uploadSlug,
          regionSlugs,
          transformedFilepath,
          tempFolder,
          regionAndDatasetFolder,
          api,
          appEnv,
          instance,
        )
        if (!metaData.tileEncoding && metaData.mapRenderFormat !== 'geojson') {
          foldersWithoutTileEncoding.push(regionAndDatasetFolder)
        }
        break
      }
    }

    green('  OK')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    red(`  FAILED to process "${regionAndDatasetFolder}": ${message}`)
    if (error instanceof Error && error.stack) {
      console.error(error.stack)
    }
    failedFolders.push({ folder: regionAndDatasetFolder, error: message })
  }
}

// List processed temp geojson files when --keep-tmp present for easy access to check the file
if (keepTemporaryFiles) {
  inverse('Processed temporary files')
  const tempGeojsonFiles = fs
    .readdirSync(tempFolder)
    .filter((file) => file.endsWith('.geojson') || file.endsWith('.geojson.gz'))
    .filter((file) => (folderFilterTerm ? file.includes(folderFilterTerm) : true))
    .sort()
  for (const file of tempGeojsonFiles) {
    console.log(`  ${path.join(tempFolder, file)}`)
  }
}

// Clean up
if (!keepTemporaryFiles) {
  fs.rmSync(tempFolder, { recursive: true, force: true })
}

// The script runs from agents. This tells the agent to let the user decide about MLT per dataset.
if (foldersWithoutTileEncoding.length > 0) {
  yellow(
    `${foldersWithoutTileEncoding.length} dataset(s) have no \`tileEncoding\` in meta.ts, so their PMTiles use Mapbox Vector Tiles (MVT):`,
  )
  for (const folder of foldersWithoutTileEncoding.slice(0, 20)) yellow(`  - ${folder}`)
  if (foldersWithoutTileEncoding.length > 20) {
    yellow(`  - … and ${foldersWithoutTileEncoding.length - 20} more`)
  }
  yellow(
    "  Set `tileEncoding` explicitly for every dataset you update, so this list gets shorter with each update. Ask the user which one: `'mlt'` (MapLibre Tiles, about 20 % smaller files) only if no other app loads the PMTiles file (search the other FMC repos for the upload slug; nudafa, Trassenscout, infravelo-apps and the iD radnetz editor cannot read MLT yet), otherwise `'mvt'`. Add it below `dataSourceType` in meta.ts; for `'mlt'` run the script again for that folder.",
  )
}

if (failedFolders.length > 0) {
  red(`Pipeline finished with ${failedFolders.length} failed folder(s):`)
  for (const { folder, error } of failedFolders) {
    red(`  - ${folder}: ${error}`)
  }
  // The script runs from agents. This tells the agent to migrate the dataset on its own.
  if (rejectedDocumentedKeys) yellow(documentedKeysMigrationGuide)
  inverse('DONE (with errors)')
  process.exit(1)
}

inverse('DONE')
