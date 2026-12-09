import { describe, expect, test } from 'vitest'
import { styleGroupOfLayerConfig, styleGroupProblems } from './mapDatasetUploadStyleGroups'

const group = { id: 'datensatz-b', title: 'Datensatz B' }
const config = (title: string, styleGroup?: string, categoryKey = 'infravelo/ergebnisse') => ({
  title,
  subId: title.toLowerCase(),
  styleGroup,
  categoryKey,
})

describe('styleGroupProblems', () => {
  test('accepts a group with two configs and ungrouped configs', () => {
    expect(
      styleGroupProblems(
        [group],
        [config('Standard', 'datensatz-b'), config('OFM', 'datensatz-b'), config('Andere')],
      ),
    ).toEqual([])
  })

  test('reports unknown groups, small groups, mixed categories and duplicate ids', () => {
    expect(
      styleGroupProblems(
        [group, group],
        [config('Standard', 'datensatz-b'), config('OFM', 'datensatz-b', 'x'), config('C', 'c')],
      ),
    ).toEqual([
      'styleGroups: id "datensatz-b" is used more than once',
      'config "C": styleGroup "c" is missing in styleGroups',
      'styleGroup "datensatz-b": all its configs need the same categoryKey',
    ])
    expect(styleGroupProblems([group], [config('Standard', 'datensatz-b')])).toEqual([
      'styleGroup "datensatz-b" needs at least two configs, has 1',
    ])
  })

  test('reports styles of one group that share a subId', () => {
    expect(
      styleGroupProblems(
        [group],
        [config('Standard', 'datensatz-b'), config('OFM', 'datensatz-b')].map((entry) => ({
          ...entry,
          subId: undefined,
        })),
      ),
    ).toEqual(['styleGroup "datensatz-b": each config needs its own subId (one may omit it)'])
  })
})

describe('styleGroupOfLayerConfig', () => {
  const upload = {
    configs: [
      { title: 'Standard', styleGroup: 'datensatz-b' },
      { title: 'OFM', subId: 'ofm', styleGroup: 'datensatz-b' },
      { title: 'Andere', subId: 'andere' },
    ],
    styleGroups: [{ ...group, pretitle: 'Radnetz' }],
  }

  test('finds the group of a layer config by its subId', () => {
    expect(styleGroupOfLayerConfig(upload, null)).toEqual({ ...group, pretitle: 'Radnetz' })
    expect(styleGroupOfLayerConfig(upload, 'ofm')?.id).toBe('datensatz-b')
  })

  test('is null for configs without a group and datasets without style groups', () => {
    expect(styleGroupOfLayerConfig(upload, 'andere')).toBeNull()
    expect(styleGroupOfLayerConfig({ ...upload, styleGroups: null }, null)).toBeNull()
  })
})
