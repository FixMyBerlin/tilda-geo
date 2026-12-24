import type {
  RegionDataset,
  RegionDatasetUser,
} from '@/server/uploads/queries/getUploadsForRegion.server'
import { translations } from '../SidebarInspector/TagsTable/translations/translations.const'
import { createSourceKeyStaticDatasets } from '../utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { staticDatasetFullName } from '../utils/staticDatasetFullName'
import { type MapFilterKey, mapFilterLabel } from './mapFilterKeys'

/** A table name (`mapFilterDatasets.const.ts`) never starts with it. */
const staticIdPrefix = 'static-'

export const mapFilterStaticId = (uploadId: string) => `${staticIdPrefix}${uploadId}`

export const isMapFilterStaticId = (datasetId: string) => datasetId.startsWith(staticIdPrefix)

/** The legend of a config, with its dataset as the `table` of each `filter`. */
export const staticDatasetLegends = ({ id, legends }: Pick<RegionDataset, 'id' | 'legends'>) =>
  legends?.map(({ filter, ...legend }) => ({
    ...legend,
    ...(filter && { filter: { ...filter, table: mapFilterStaticId(id) } }),
  }))

type StoredKey = NonNullable<RegionDatasetUser['mapFilter']>['keys'][number]

/** The dataset's translations over the global ones; none when the inspector shows raw values. */
const messagesOf = (dataset: Pick<RegionDatasetUser, 'inspector'>) =>
  dataset.inspector.enabled && !dataset.inspector.disableTranslations
    ? { ...translations, ...dataset.inspector.translations }
    : {}

/** What a kind adds to a key: the values with their labels, or the range. */
const partsOfKind = (entry: StoredKey, valueLabel: (value: string) => string) => {
  switch (entry.kind) {
    case 'enum':
    case 'list':
      return {
        values: entry.values.map((value) => ({ value, label: valueLabel(value) })),
        format: 'string' as const,
      }
    case 'text':
    case 'ids':
      return { values: [], format: 'string' as const }
    case 'number':
      return { values: [], range: entry.range, format: 'number' as const }
  }
}

const keysOfDataset = (dataset: Pick<RegionDatasetUser, 'id' | 'inspector'>, keys: StoredKey[]) => {
  const messages = messagesOf(dataset)
  const label = (translationKey: string, fallback: string) =>
    mapFilterLabel(messages, `${dataset.id}--${translationKey}`, fallback)
  return keys.map(
    (entry) =>
      ({
        key: entry.key,
        kind: entry.kind,
        label: label(`${entry.key}--key`, entry.key),
        ...partsOfKind(entry, (value) => label(`${entry.key}=${value}`, value)),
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
        id: mapFilterStaticId(uploadId),
        name: staticDatasetFullName(first.styleGroup ?? first),
        configs: configs.map(configOf),
        renderedPmtilesUrl: first.mapRenderFormat === 'pmtiles' ? first.mapRenderUrl : undefined,
        keys: keysOfDataset(first, first.mapFilter.keys),
      },
    ]
  })
}
