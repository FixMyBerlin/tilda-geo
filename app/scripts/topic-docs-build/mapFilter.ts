import type { TableId } from '../../src/components/regionen/pageRegionSlug/mapData/mapDataSources/tables.const'
import type {
  MapFilterRange,
  MapFilterTopicDocKey,
} from '../../src/components/regionen/pageRegionSlug/mapFilter/mapFilterDatasets.const'
import type { TopicDocAttributeFormat, TopicDocsYaml } from '../../src/data/topicDocs/schema'
import type { CompiledAttribute } from './types'

/**
 * The slider of a number whose attribute sets no range in `mapFilter`. Only for a format where one
 * range fits every attribute. The upper end stands for "and more".
 */
const defaultRanges: Partial<Record<TopicDocAttributeFormat, MapFilterRange>> = {
  kilometer_per_hour: { min: 0, max: 130, step: 10 },
}

const rangeOfAttribute = ({ key, type, mapFilter }: CompiledAttribute, tableName: string) => {
  const range = typeof mapFilter === 'object' ? mapFilter : defaultRanges[type]
  if (!range) {
    throw new Error(
      `"${tableName}.${key}" is a number the map filter offers: set its range with \`mapFilter: { min, max, step }\`, or \`mapFilter: false\`.`,
    )
  }
  return range
}

/**
 * How the filter offers an attribute follows from its `format` and `values`; `mapFilter` in the
 * YAML only says where that does not fit. `undefined`: not offered.
 */
const kindOfAttribute = ({ type, values, mapFilter }: CompiledAttribute) => {
  if (mapFilter === false || type === 'ignore' || type === 'date') return undefined
  if (mapFilter === 'text' || mapFilter === 'ids') return mapFilter
  // `sanitized_strings` can hold more than the documented values, so `mixed` also offers "other".
  if (values?.length) return type === 'sanitized_strings' ? 'mixed' : 'enum'
  return type === 'string' || type === 'sanitized_strings' ? 'text' : 'number'
}

const compileKey = (
  attribute: CompiledAttribute,
  tableName: string,
): MapFilterTopicDocKey | undefined => {
  const kind = kindOfAttribute(attribute)
  if (!kind) return undefined
  const { key, type, values } = attribute
  const base = { key, kind, format: type } as const
  switch (kind) {
    case 'enum':
    case 'mixed':
      return { ...base, values: values?.map(({ value }) => value) }
    case 'number':
      return { ...base, range: rangeOfAttribute(attribute, tableName) }
    case 'text':
      return values?.length ? { ...base, valuesDocTable: tableName } : base
    case 'ids':
      return base
  }
}

/** `surface_source` and `surface_confidence` are set in the chip of `surface`. */
const parentKeyOf = (key: string) => key.match(/^(.+)_(source|confidence)$/)?.[1]

/** The attributes the filter offers, in the order of the topic doc. */
export const compileMapFilterKeys = (attributes: CompiledAttribute[], tableName: string) => {
  const keys = attributes.flatMap((attribute) => compileKey(attribute, tableName) ?? [])
  const offered = new Set(keys.map(({ key }) => key))
  const isSubKey = ({ key }: MapFilterTopicDocKey) => offered.has(parentKeyOf(key) ?? '')
  return keys
    .filter((entry) => !isSubKey(entry))
    .map((entry) => {
      const subKeys = keys.filter(({ key }) => parentKeyOf(key) === entry.key)
      return subKeys.length ? { ...entry, subKeys } : entry
    })
}

/** Per table the one whose `mapFilter` says `shadowOf` it. */
export const mapFilterShadowTables = (docsByTableName: Map<string, TopicDocsYaml>) => {
  const shadowTables = new Map<string, TableId>()
  for (const [tableName, { mapFilter }] of docsByTableName) {
    if (typeof mapFilter !== 'object') continue
    const { shadowOf } = mapFilter
    if (docsByTableName.get(shadowOf)?.mapFilter !== true || shadowTables.has(shadowOf)) {
      throw new Error(
        `"${tableName}": \`shadowOf: ${shadowOf}\` needs a table with \`mapFilter: true\` and no other shadow.`,
      )
    }
    shadowTables.set(shadowOf, tableName as TableId)
  }
  return shadowTables
}
