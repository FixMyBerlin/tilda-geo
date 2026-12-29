import { describe, expect, test } from 'vitest'
import type { MapDataCategoryConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/type'
import { type NoteMapView, zodNoteMapView } from '@/server/notes/noteMapView'
import type { StaticDatasetListItem } from '../../../SidebarLayerControls/StaticDatasets/staticDatasetListItems'
import { applyAllNoteCategories, applyAllNoteDatasets, applyNoteDataset } from './applyNoteMapView'
import { compareNoteMapView } from './compareNoteMapView'
import { createNoteMapView } from './noteMapViewSnapshot'

const category = (id: string, active: boolean, style: string) =>
  ({
    id,
    name: id,
    active,
    subcategories: [
      {
        id: `${id}_sub`,
        name: 'Stil',
        ui: 'dropdown',
        styles: ['hidden', 'default', 'width'].map((styleId) => ({
          id: styleId,
          name: styleId,
          active: styleId === style,
        })),
      },
    ],
  }) as unknown as MapDataCategoryConfig

const datasetItems = [
  {
    type: 'dataset',
    key: 'nodes-a',
    fullName: 'Knotenpunkte',
    dataset: { categoryTitle: 'Kartierung' },
  },
  {
    type: 'dataset',
    key: 'nodes-b',
    fullName: 'Knotenpunkte',
    dataset: { categoryTitle: 'Ergebnisse' },
  },
  {
    type: 'styleGroup',
    key: 'net',
    fullName: 'Netz',
    styles: [
      { key: 'net--all', dataset: { title: 'Gesamtnetz', categoryTitle: 'Netz' } },
      { key: 'net--main', dataset: { title: 'Vorrangnetz', categoryTitle: 'Netz' } },
    ],
  },
] as unknown as [StaticDatasetListItem, StaticDatasetListItem, StaticDatasetListItem]

const categoriesConfig = [category('bikelanes', true, 'default'), category('roads', false, 'width')]
const catalog = {
  categoriesConfig,
  datasetItems,
  backgrounds: [{ id: 'default', name: 'Standard' }],
  filterDatasetNames: new Map<string, string>(),
}
const view = (change: Partial<NoteMapView> = {}) => ({
  ...createNoteMapView({
    categoriesConfig,
    datasets: [],
    background: 'default',
    filter: undefined,
  }),
  ...change,
})
const statusById = (note: NoteMapView, mine: NoteMapView) =>
  Object.fromEntries(compareNoteMapView(note, mine, catalog).map(({ id, status }) => [id, status]))

describe('createNoteMapView()', () => {
  test('keeps active categories only', () => {
    expect(view().categories).toEqual([
      { id: 'bikelanes', subcategories: [{ id: 'bikelanes_sub', style: 'default' }] },
    ])
  })

  test('leaves out a style that draws nothing', () => {
    const snapshot = createNoteMapView({
      categoriesConfig: [category('bikelanes', true, 'hidden')],
      datasets: [],
      background: 'default',
      filter: undefined,
    })
    expect(snapshot.categories).toEqual([{ id: 'bikelanes', subcategories: [] }])
  })
})

describe('compareNoteMapView()', () => {
  test('datasets with the same title stay apart by their category', () => {
    const rows = compareNoteMapView(
      view({ datasets: ['nodes-b'] }),
      view({ datasets: ['nodes-a'] }),
      catalog,
    ).filter(({ kind }) => kind === 'dataset')
    expect(rows.map(({ context, status }) => [context, status])).toEqual([
      ['Kartierung', 'extra'],
      ['Ergebnisse', 'missing'],
    ])
  })

  test('another style of the same entry is different, not missing', () => {
    const row = compareNoteMapView(
      view({ datasets: ['net--main'] }),
      view({ datasets: ['net--all'] }),
      catalog,
    ).find(({ id }) => id === 'net')
    expect(row).toMatchObject({
      status: 'different',
      changes: [{ note: 'Vorrangnetz' }],
    })
  })

  test('a removed style is unavailable, not switched off', () => {
    const note = view({
      categories: [{ id: 'bikelanes', subcategories: [{ id: 'bikelanes_sub', style: 'gone' }] }],
    })
    expect(statusById(note, view())).toEqual({
      bikelanes: 'same',
      'bikelanes-bikelanes_sub': 'unavailable',
      background: 'same',
    })
    expect(applyAllNoteCategories(categoriesConfig, note)[0]).toEqual({
      ...categoriesConfig[0],
      active: true,
    })
  })

  test('a removed subcategory is unavailable', () => {
    const note = view({
      categories: [
        {
          id: 'bikelanes',
          subcategories: [
            { id: 'bikelanes_sub', style: 'default' },
            { id: 'gone', style: 'default' },
          ],
        },
      ],
    })
    expect(statusById(note, view())).toMatchObject({
      bikelanes: 'same',
      'bikelanes-gone': 'unavailable',
    })
  })

  test('what the region no longer has is unavailable', () => {
    const note = view({
      categories: [{ id: 'gone', subcategories: [] }],
      datasets: ['removed'],
      background: 'old-imagery',
    })
    expect(statusById(note, view())).toEqual({
      bikelanes: 'extra',
      gone: 'unavailable',
      removed: 'unavailable',
      background: 'unavailable',
    })
  })
})

describe('applying the view of a note', () => {
  test('all categories: the result compares as the same', () => {
    const note = view({
      categories: [{ id: 'roads', subcategories: [{ id: 'roads_sub', style: 'default' }] }],
    })
    const applied = view({
      categories: createNoteMapView({
        categoriesConfig: applyAllNoteCategories(categoriesConfig, note),
        datasets: [],
        background: 'default',
        filter: undefined,
      }).categories,
    })
    expect(statusById(note, applied)).toEqual({ roads: 'same', background: 'same' })
  })

  test('a checkbox that was off is switched off', () => {
    const footways = {
      id: 'roads',
      name: 'roads',
      active: true,
      subcategories: [
        {
          id: 'footways',
          name: 'Wege',
          ui: 'checkbox',
          styles: [{ id: 'default', name: 'default', active: true }],
        },
      ],
    } as unknown as MapDataCategoryConfig
    const note = view({ categories: [{ id: 'roads', subcategories: [] }] })
    const [applied] = applyAllNoteCategories([footways], note)
    expect(applied?.subcategories[0]?.styles[0]?.active).toBe(false)
  })

  test('one dataset: replaces the style and keeps the others', () => {
    const datasets = applyNoteDataset(
      ['nodes-a', 'net--all'],
      view({ datasets: ['net--main'] }),
      datasetItems[2],
    )
    expect(new Set(datasets)).toEqual(new Set(['net--main', 'nodes-a']))
  })

  test('all datasets: skips what the viewer can not see', () => {
    expect(applyAllNoteDatasets(view({ datasets: ['nodes-a', 'removed'] }), datasetItems)).toEqual([
      'nodes-a',
    ])
  })
})

describe('zodNoteMapView', () => {
  test('a filter without any known condition is no filter', () => {
    const parsed = zodNoteMapView.parse({
      ...view(),
      filter: { by: { roads: { width: 'broken' } } },
    })
    expect(parsed.filter).toBeUndefined()
  })
})
