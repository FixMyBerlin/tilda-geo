import type { z } from 'zod'
import { TRANSLATION_BREAK_MARKER } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/translations/translationBreakMarker'
import { translations } from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/translations/translations.const'
import { getTopicDocTableAttributes, isNumericTopicDocFormat } from '@/data/topicDocs/inspector'
import type { TopicDocAttributeFormat, TopicDocNumericFormat } from '@/data/topicDocs/schema'
import type { mapFilterKeyKindSchema } from '@/server/uploads/mapDatasetUploadConfigs.schema'
import { routeRelationsKey } from '../routeRelations/routeRelations'
import {
  type MapFilterRange,
  type MapFilterTable,
  mapFilterTables,
} from './mapFilterDatasets.const'

export type MapFilterKey = {
  key: string
  /** `ids`: an id list (`route_relations`, `id`); set from the inspector, not offered to add. */
  kind: z.infer<typeof mapFilterKeyKindSchema> | 'ids'
  label: string
  /** The documented values (`enum`, `mixed`), the items (`list`). */
  values: { value: string; label: string }[]
  range?: MapFilterRange
  format: TopicDocAttributeFormat
  /**
   * The topic doc that lists values of a tag that is searched as text: the search reads the
   * stored value, the doc translates it.
   */
  valuesDocTable?: string
  /** `<key>_source` and `<key>_confidence`, set in the chip of their tag. */
  subKeys: MapFilterKey[]
}

export const withSubKeys = (filterKey: MapFilterKey) => [filterKey, ...filterKey.subKeys]

const hiddenPurposes = new Set(['rendering', 'processing', 'experimentation'])

const subKeySuffixes = ['_source', '_confidence']

const defaultRanges = {
  number: { min: 0, max: 100, step: 1 },
  meter: { min: 0, max: 10, step: 0.1 },
  kilometer: { min: 0, max: 50, step: 0.5 },
  kilometer_per_hour: { min: 0, max: 130, step: 10 },
  square_meter: { min: 0, max: 1000, step: 10 },
  percent: { min: 0, max: 100, step: 5 },
  minutes: { min: 0, max: 120, step: 5 },
  floors: { min: 0, max: 20, step: 1 },
  population_label: { min: 0, max: 1_000_000, step: 1000 },
} satisfies Record<TopicDocNumericFormat, MapFilterRange>

/** Tags whose values do not fit the range of their format. The upper end stands for "and more". */
const rangesByKey: Record<string, MapFilterRange> = {
  length: { min: 0, max: 1000, step: 10 },
  capacity: { min: 0, max: 100, step: 1 },
  buffer_left: { min: 0, max: 5, step: 0.1 },
  buffer_right: { min: 0, max: 5, step: 0.1 },
  distance: { min: 0, max: 800, step: 10 },
  'capacity:cargo_bike': { min: 0, max: 20, step: 1 },
  count: { min: 0, max: 20, step: 1 },
  area: { min: 0, max: 5000, step: 50 },
  road_width: { min: 0, max: 20, step: 0.5 },
  direction: { min: 0, max: 360, step: 15 },
  admin_level: { min: 2, max: 11, step: 1 },
  population: { min: 0, max: 500_000, step: 5000 },
}

export const mapFilterLabel = (
  messages: Record<string, string | undefined>,
  translationKey: string,
  fallback: string,
) => (messages[translationKey] ?? fallback).replaceAll(TRANSLATION_BREAK_MARKER, '\u00ad')

const label = (translationKey: string, fallback: string) =>
  mapFilterLabel(translations, translationKey, fallback)

/** Ids, links and photo keys: nothing a person filters by. */
const hiddenKeyPattern =
  /^(_|id$|osm_|mapillary($|_(?!coverage))|website$|wikipedia$|wikidata$|geom_sources$|tag_sources$|regionalschluessel$)/

/**
 * Sign codes (`DE:240`, `DE:239,1022-10`; several joined by `;`) and the names of the sources
 * of a width (`Luftbild 2025`, `infra3D`, …): dozens to hundreds of values, so they are searched
 * as text whatever values the topic doc lists.
 */
const textKeyPattern = /^(traffic_sign(:|$)|width_source$)/

type TopicDocTableAttribute = ReturnType<typeof getTopicDocTableAttributes>[number]

const kindOfAttribute = (
  attribute: TopicDocTableAttribute,
  override: NonNullable<MapFilterTable['keys']>[string] | undefined,
) => {
  const hasValues = (attribute.values?.length ?? 0) > 0
  if (override?.hide) return undefined
  if (attribute.type === 'ignore' || attribute.type === 'date') return undefined
  if (!override?.show) {
    if (attribute.purpose && hiddenPurposes.has(attribute.purpose)) return undefined
    if (hiddenKeyPattern.test(attribute.key)) return undefined
  }
  if (override?.kind) return override.kind
  if (attribute.key === routeRelationsKey) return 'ids'
  if (textKeyPattern.test(attribute.key)) return 'text'
  if (attribute.type === 'sanitized_strings') return hasValues ? 'mixed' : 'text'
  if (isNumericTopicDocFormat(attribute.type)) return hasValues ? 'enum' : 'number'
  return hasValues ? 'enum' : 'text'
}

const keysOfTable = (table: MapFilterTable) => {
  const docTable = table.docTable ?? table.table
  const valueLabel = (key: string, value: string) =>
    label(`${table.sourceId}--${key}=${value}`, value)
  const byKey = new Map<string, MapFilterKey>()

  for (const attribute of getTopicDocTableAttributes(docTable)) {
    const override = table.keys?.[attribute.key]
    const kind = kindOfAttribute(attribute, override)
    if (!kind || byKey.has(attribute.key)) continue
    const hasDocumentedValues = kind === 'enum' || kind === 'mixed'
    byKey.set(attribute.key, {
      key: attribute.key,
      kind,
      label: label(`${table.sourceId}--${attribute.key}--key`, attribute.key),
      values: (hasDocumentedValues ? (attribute.values ?? []) : []).map((value) => ({
        value,
        label: valueLabel(attribute.key, value),
      })),
      range:
        kind === 'number' && isNumericTopicDocFormat(attribute.type)
          ? (override?.range ?? rangesByKey[attribute.key] ?? defaultRanges[attribute.type])
          : undefined,
      format: attribute.type,
      valuesDocTable: kind === 'text' && (attribute.values?.length ?? 0) > 0 ? docTable : undefined,
      subKeys: [],
    })
  }

  // The feature id is a column of every table, not a tag, so no topic doc lists it. The inspector
  // filters by it.
  byKey.set('id', {
    key: 'id',
    kind: 'ids',
    label: 'Element',
    values: [],
    format: 'string',
    subKeys: [],
  })

  const keys: MapFilterKey[] = []
  for (const entry of byKey.values()) {
    const suffix = subKeySuffixes.find((candidate) => entry.key.endsWith(candidate))
    const parent = suffix ? byKey.get(entry.key.slice(0, -suffix.length)) : undefined
    if (parent) {
      parent.subKeys.push(entry)
    } else {
      keys.push(entry)
    }
  }
  return keys
}

const keysByTable = new Map(mapFilterTables.map((table) => [table, keysOfTable(table)]))

/** The tags a table can be filtered by, in the order of its topic doc. */
export const mapFilterKeysOfTable = (table: MapFilterTable) => keysByTable.get(table) ?? []
