import { TRANSLATION_BREAK_MARKER } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/translations/translationBreakMarker'
import { translations } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/translations/translations.const'
import {
  type MapFilterTable,
  mapFilterTables,
  type MapFilterTopicDocKey,
} from './mapFilterDatasets.const'

/** `values` are the documented values (`enum`, `mixed`) or the items (`list`). */
export type MapFilterKey = Omit<MapFilterTopicDocKey, 'values' | 'subKeys'> & {
  label: string
  values: { value: string; label: string }[]
  subKeys: MapFilterKey[]
}

export const withSubKeys = (filterKey: MapFilterKey) => [filterKey, ...filterKey.subKeys]

export const mapFilterLabel = (
  messages: Record<string, string | undefined>,
  translationKey: string,
  fallback: string,
) => (messages[translationKey] ?? fallback).replaceAll(TRANSLATION_BREAK_MARKER, '\u00ad')

const label = (translationKey: string, fallback: string) =>
  mapFilterLabel(translations, translationKey, fallback)

/**
 * The id of the feature itself (`way/994948846`), so that the map can show a single one: the
 * inspector previews and sets it for a linked OSM element (`TagsTableRowRelatedTildaFeatures`).
 * Every table has it as a column of its own next to the tags, so no topic doc describes it. The
 * menu does not offer it (kind `ids`), only its chip shows once it is set.
 */
const featureIdKey: MapFilterKey = {
  key: 'id',
  kind: 'ids',
  label: 'Element',
  values: [],
  format: 'string',
  subKeys: [],
}

const keysOfTable = ({ keys, sourceId }: MapFilterTable) => {
  const withLabels = ({
    values = [],
    subKeys = [],
    ...entry
  }: MapFilterTopicDocKey): MapFilterKey => ({
    ...entry,
    label: label(`${sourceId}--${entry.key}--key`, entry.key),
    values: values.map((value) => ({
      value,
      label: label(`${sourceId}--${entry.key}=${value}`, value),
    })),
    subKeys: subKeys.map(withLabels),
  })
  return [...keys.map(withLabels), featureIdKey]
}

const keysByTable = new Map(mapFilterTables.map((table) => [table, keysOfTable(table)]))

/** The tags a table can be filtered by, in the order of its topic doc. */
export const mapFilterKeysOfTable = (table: MapFilterTable) => keysByTable.get(table) ?? []
