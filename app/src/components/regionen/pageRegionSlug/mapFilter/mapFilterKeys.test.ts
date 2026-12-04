import { describe, expect, test } from 'vitest'
import { getTopicDocByTableName } from '@/data/topicDocs/runtime'
import { mapFilterTables } from './mapFilterDatasets.const'
import { mapFilterKeysOfTable } from './mapFilterKeys'

const plain = (label: string) => label.replaceAll('&shy;', '­')

describe('mapFilterKeysOfTable', () => {
  // The filter reads its labels from the inspector translations of the source of a table, not
  // from the topic doc of the table, so that the map page does not load the full topic docs.
  test.each(mapFilterTables.map((table) => [table.table, table] as const))(
    'the labels of %s are the ones of its topic doc',
    (_id, table) => {
      const attributes = getTopicDocByTableName(table.docTable ?? table.table)?.attributes
      for (const filterKey of mapFilterKeysOfTable(table).flatMap((key) => [key, ...key.subKeys])) {
        const attribute = attributes?.find((candidate) => candidate.key === filterKey.key)
        expect(filterKey.label, filterKey.key).toBe(plain(attribute?.label ?? ''))
        for (const value of filterKey.values) {
          const documented = attribute?.values?.find((candidate) => candidate.value === value.value)
          if (!documented) continue
          expect(value.label, `${filterKey.key}=${value.value}`).toBe(plain(documented.label))
        }
      }
    },
  )
})
