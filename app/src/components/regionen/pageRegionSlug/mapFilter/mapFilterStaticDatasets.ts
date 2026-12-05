import type { RegionDatasetUser } from '@/server/uploads/queries/getUploadsForRegion.server'
import { translations } from '../SidebarInspector/TagsTable/translations/translations.const'
import { createSourceKeyStaticDatasets } from '../utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { staticDatasetFullName } from '../utils/staticDatasetFullName'
import { mapFilterLabel, type MapFilterKey } from './mapFilterKeys'

/** A table name (`mapFilterDatasets.const.ts`) never starts with it. */
const staticIdPrefix = 'static-'

export const isMapFilterStaticId = (datasetId: string) => datasetId.startsWith(staticIdPrefix)

/** The keys of the dataset and their labels: the dataset's translations over the global ones. */
const keysOfDataset = (
  dataset: Pick<RegionDatasetUser, 'id' | 'inspector'>,
  mapFilterKeys: NonNullable<RegionDatasetUser['mapFilter']>['keys'],
) => {
  const messages =
    dataset.inspector.enabled && !dataset.inspector.disableTranslations
      ? { ...translations, ...dataset.inspector.translations }
      : {}
  return mapFilterKeys.map(
    ({ key, kind, values, range }) =>
      ({
        key,
        kind,
        label: mapFilterLabel(messages, `${dataset.id}--${key}--key`, key),
        values: (values ?? []).map((value) => ({
          value,
          label: mapFilterLabel(messages, `${dataset.id}--${key}=${value}`, value),
        })),
        range,
        format: kind === 'number' ? 'number' : 'string',
        subKeys: [],
      }) satisfies MapFilterKey,
  )
}

/** A config (style) of the dataset: its source, also its key in the `data` param. */
const configOf = (dataset: RegionDatasetUser) => ({
  sourceKey: createSourceKeyStaticDatasets(dataset.id, dataset.subId),
  sourceLayer: dataset.mapRenderFormat === 'pmtiles' ? ('default' as const) : undefined,
  minzoom: dataset.layers.length > 0 ? Math.min(...dataset.layers.map((l) => l.minzoom ?? 0)) : 0,
})

/**
 * One per upload: the upload script stores the same resolved `mapFilter` with every config of an
 * upload. Named like the dataset in the sidebar.
 */
export const mapFilterStaticDatasets = (datasets: RegionDatasetUser[]) => {
  const byUpload = new Map<string, RegionDatasetUser[]>()
  for (const dataset of datasets) {
    if (!dataset.mapFilter?.keys.length) continue
    byUpload.set(dataset.id, [...(byUpload.get(dataset.id) ?? []), dataset])
  }
  return [...byUpload.entries()].flatMap(([uploadId, configs]) => {
    const [first] = configs
    if (!first?.mapFilter) return []
    return [
      {
        id: `${staticIdPrefix}${uploadId}`,
        name: staticDatasetFullName(first.styleGroup ?? first),
        configs: configs.map(configOf),
        keys: keysOfDataset(first, first.mapFilter.keys),
      },
    ]
  })
}
