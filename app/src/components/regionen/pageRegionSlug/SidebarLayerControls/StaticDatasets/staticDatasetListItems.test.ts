import { describe, expect, test } from 'vitest'
import type { RegionDataset } from '@/server/uploads/queries/getUploadsForRegion.server'
import {
  activeStyleKey,
  createStaticDatasetListItems,
  listItemDefaultKey,
  selectStyle,
} from './staticDatasetListItems'

const dataset = (
  id: string,
  title: string,
  subId?: string,
  styleGroup?: { key: string; title: string; position: number },
  pretitle?: string,
) => ({ id, pretitle, title, subId, styleGroup: styleGroup ?? null }) as RegionDataset

describe('createStaticDatasetListItems', () => {
  test('bundles the configs of a style group in meta.ts order and sorts entries by full name', () => {
    const group = { key: 'b-upload:datensatz-b', title: 'Datensatz B' }
    const items = createStaticDatasetListItems([
      dataset('b-upload', 'Oberflächenmaterial', 'ofm', { ...group, position: 1 }),
      dataset('z-upload', 'Zebra'),
      dataset('b-upload', 'Standard', undefined, { ...group, position: 0 }),
      dataset('a-upload', 'Anfang'),
    ])

    expect(items.map((item) => item.fullName)).toEqual(['Anfang', 'Datensatz B', 'Zebra'])
    const styleGroup = items[1]
    expect(styleGroup?.type).toBe('styleGroup')
    if (styleGroup?.type !== 'styleGroup') return
    expect(styleGroup.styles.map(({ key }) => key)).toEqual(['b-upload', 'b-upload--ofm'])
    expect(listItemDefaultKey(styleGroup)).toBe('b-upload')
  })

  test('sorts by full name, numbers naturally and umlauts with their letter', () => {
    const items = createStaticDatasetListItems([
      dataset('a', 'Netz 10', undefined, undefined, 'Radnetz'),
      dataset('b', 'Netz 2', undefined, undefined, 'Radnetz'),
      dataset('c', 'Zählstellen'),
      dataset('d', 'Ärzte', undefined, undefined, 'Radnetz'),
      dataset('e', 'Zebra'),
      dataset('f', 'Alles', undefined, undefined, 'Zukunft'),
    ])
    expect(items.map((item) => item.fullName)).toEqual([
      'Radnetz – Ärzte',
      'Radnetz – Netz 2',
      'Radnetz – Netz 10',
      'Zählstellen',
      'Zebra',
      'Zukunft – Alles',
    ])
  })

  test('keeps configs without style group as their own entries', () => {
    const items = createStaticDatasetListItems([
      dataset('parken', 'Öffentlich', 'pub'),
      dataset('parken', 'Privat', 'priv'),
    ])
    expect(items.map((item) => [item.type, item.key])).toEqual([
      ['dataset', 'parken--pub'],
      ['dataset', 'parken--priv'],
    ])
  })
})

describe('selectStyle', () => {
  const styleKeys = ['c', 'c--vgl']

  test('replaces the active style in place', () => {
    expect(selectStyle(['x', 'c', 'y'], styleKeys, 'c--vgl')).toEqual(['x', 'c--vgl', 'y'])
  })

  test('cleans up URLs that hold several styles of one group', () => {
    expect(selectStyle(['c--vgl', 'x', 'c'], styleKeys, 'c')).toEqual(['c', 'x'])
  })

  test('appends the style when the group is off', () => {
    expect(selectStyle(['x'], styleKeys, 'c--vgl')).toEqual(['x', 'c--vgl'])
  })
})

test('activeStyleKey returns the first style of the group in the data param', () => {
  expect(activeStyleKey(['x', 'c--vgl', 'c'], ['c', 'c--vgl'])).toBe('c--vgl')
  expect(activeStyleKey(['x'], ['c', 'c--vgl'])).toBeUndefined()
})
