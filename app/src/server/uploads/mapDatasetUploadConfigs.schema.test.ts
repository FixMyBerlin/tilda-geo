import { describe, expect, test } from 'vitest'
import { parseMapDatasetUploadConfigs } from './mapDatasetUploadConfigs.schema'

const configWith = (relatedTildaFeatures: unknown) => [
  {
    title: 'Datensatz B',
    inspector: { enabled: true, rows: 'all', relatedTildaFeatures },
  },
]

const relatedOf = (json: unknown) => {
  const [config] = parseMapDatasetUploadConfigs(json)
  return config?.inspector?.enabled ? config.inspector.relatedTildaFeatures : undefined
}

describe('inspector.relatedTildaFeatures', () => {
  test('keeps keys', () => {
    expect(relatedOf(configWith({ keys: ['tilda_id', 'tilda_ids'] }))).toEqual({
      keys: ['tilda_id', 'tilda_ids'],
    })
  })

  test('reads a stored single key as keys', () => {
    expect(relatedOf(configWith({ key: 'tilda_ids' }))).toEqual({ keys: ['tilda_ids'] })
  })
})

describe('inspector.rows', () => {
  const rowsOf = (inspector: object) => {
    const [config] = parseMapDatasetUploadConfigs([
      { title: 'Datensatz', inspector: { enabled: true, ...inspector } },
    ])
    return config?.inspector?.enabled ? config.inspector.rows : undefined
  }
  const chart = { type: 'shareBar', colors: { Radweg: '#9FDFB1' } }

  test('mixes rows and groups in their order', () => {
    const rows = [
      { key: 'anteile', chart },
      {
        group: 'Details',
        defaultOpen: true,
        rows: [{ key: 'a' }, { key: 'b', hideIfEmpty: true }],
      },
      { key: 'c' },
    ]
    expect(rowsOf({ rows })).toEqual(rows)
  })

  test.each([
    ['a plain string', { rows: ['a'] }],
    ['a group without rows', { rows: [{ group: 'Details' }] }],
    ['a group in a group', { rows: [{ group: 'A', rows: [{ group: 'B', rows: [] }] }] }],
    ['charts next to rows', { rows: 'all', charts: {} }],
    ['rows and documentedKeys', { rows: 'all', documentedKeys: false }],
  ])('rejects %s', (_, inspector) => {
    expect(() => rowsOf(inspector)).toThrow()
  })

  test('reads stored documentedKeys and charts', () => {
    expect(rowsOf({ documentedKeys: false })).toBe('all')
    expect(
      rowsOf({ documentedKeys: ['a', 'b__if_present', 'anteile'], charts: { anteile: chart } }),
    ).toEqual([{ key: 'a' }, { key: 'b', hideIfEmpty: true }, { key: 'anteile', chart }])
  })
})

test('legends keep their filter', () => {
  const legend = {
    id: 'vorrangnetz',
    name: 'Radvorrangnetz',
    style: { type: 'line', color: '#E20026' },
    filter: { key: 'netz', condition: ['Vorrang'] },
  }
  const [config] = parseMapDatasetUploadConfigs([{ title: 'Datensatz', legends: [legend] }])
  expect(config?.legends).toEqual([legend])
})
