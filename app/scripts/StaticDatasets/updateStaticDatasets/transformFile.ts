import path from 'node:path'
import { styleText } from 'node:util'
import { getIssues } from '@placemarkio/check-geojson'
import type { StaticDatasetMapFilterInput } from '../types'
import { import_ } from '../utils/import_'
import { addFeatureIdProperty, addUniqueIds } from './addUniqueIds'
import { deriveMapFilter } from './deriveMapFilter'
import { getDecompressedFilename } from './getDecompressedFilename'
import { validateProjection } from './validateProjection'

/**
 * @returns the transformed geojson file, and the `mapFilter` of the dataset resolved against the
 * data that is uploaded (`deriveMapFilter.ts`)
 */
export const transformFile = async (
  datasetFolderPath: string,
  geojsonFullFilename: string,
  outputFolder: string,
  {
    geojsonPrevalidated,
    featureIdKeys,
    mapFilter,
  }: {
    geojsonPrevalidated: boolean
    featureIdKeys: [string, ...string[]] | undefined
    mapFilter: StaticDatasetMapFilterInput | undefined
  },
) => {
  const datasetFolderName = datasetFolderPath.split('/').at(-1) ?? ''
  const filenameToRead = getDecompressedFilename({
    inputFilename: geojsonFullFilename,
    outputFilename: datasetFolderName,
    outputFolder,
  })
  let data = await Bun.file(filenameToRead).json()

  // INTERMEZZO: placemarkio on source only; projection validated on data that will be uploaded
  // `geojsonPrevalidated` skips it: the check holds the whole file as one more string in memory
  const issues = geojsonPrevalidated ? [] : getIssues(JSON.stringify(data))
  if (geojsonPrevalidated) {
    console.log(`  Skipping GeoJSON check (meta.geojsonPrevalidated)`)
  }
  if (issues.length > 0) {
    console.log(styleText('red', `  ERROR: GeoJSON validation issues in ${filenameToRead}`))
    for (const issue of issues) {
      console.log(
        styleText(
          issue.severity === 'error' ? 'red' : 'yellow',
          `    [${issue.severity}] ${issue.message} (bytes ${issue.from}-${issue.to})`,
        ),
      )
    }
    console.log(
      styleText(
        'yellow',
        `    Continuing — fix the source file upstream; downstream steps may fail or upload bad data.`,
      ),
    )
  }

  type TransformFunc = (data: unknown) => unknown
  const transform = await import_<TransformFunc>(datasetFolderPath, 'transform', 'transform')
  if (transform !== null) {
    console.log(`  Transforming geojson file...`)
    data = transform(data)
    validateProjection(data, `${datasetFolderName} (after transform)`)
  } else {
    validateProjection(data, filenameToRead)
  }

  data = addUniqueIds(data)
  if (featureIdKeys) data = addFeatureIdProperty(data, featureIdKeys)
  const resolvedMapFilter = mapFilter
    ? deriveMapFilter((data as { features?: [] }).features ?? [], mapFilter)
    : undefined

  const outputFullFilename = path.join(outputFolder, `${datasetFolderName}.transformed.geojson`)
  // Indentation only helps people read the file; tippecanoe does not need it
  await Bun.write(
    outputFullFilename,
    JSON.stringify(data, null, geojsonPrevalidated ? undefined : 2),
  )
  return { outputFullFilename, mapFilter: resolvedMapFilter }
}
