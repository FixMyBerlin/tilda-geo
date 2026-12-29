import { isEqual } from 'es-toolkit'
import type { MapDataCategoryConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/type'
import type { NoteMapView } from '@/server/notes/noteMapView'
import {
  activeStyleKey,
  listItemKeys,
  type StaticDatasetListItem,
} from '../../../SidebarLayerControls/StaticDatasets/staticDatasetListItems'

/**
 * - `missing`: only the note has it
 * - `different`: both have it, in another style
 * - `extra`: only the viewer has it
 * - `unavailable`: the note has it, but this region (or this viewer) does not; also a single
 *   subcategory or style
 */
type NoteMapViewStatus = 'same' | 'missing' | 'different' | 'extra' | 'unavailable'

type NoteMapViewChange = { label?: string; note: string }

export type NoteMapViewRow = {
  kind: 'category' | 'dataset' | 'background' | 'filter'
  id: string
  title: string
  /** Where to find it in the sidebar; datasets of different categories can share a title. */
  context?: string
  status: NoteMapViewStatus
  /** How the note had it set, where that differs; for a filter always what it works on. */
  changes: NoteMapViewChange[]
}

export type NoteMapViewCatalog = {
  categoriesConfig: MapDataCategoryConfig[]
  datasetItems: StaticDatasetListItem[]
  backgrounds: { id: string; name: string }[]
  /** Names by dataset id of the map filter. */
  filterDatasetNames: Map<string, string>
}

const offLabel = 'aus'

const presenceStatus = (inNote: boolean, inMine: boolean, equal: boolean) => {
  if (inNote && inMine) return equal ? 'same' : 'different'
  return inNote ? 'missing' : 'extra'
}

const compareCategories = (note: NoteMapView, mine: NoteMapView, catalog: NoteMapViewCatalog) => {
  const rows = catalog.categoriesConfig.flatMap((category): NoteMapViewRow[] => {
    const inNote = note.categories.find(({ id }) => id === category.id)
    const inMine = mine.categories.find(({ id }) => id === category.id)
    if (!inNote && !inMine) return []

    const subcategories = category.subcategories.map((subcategory) => {
      const styleOf = (view: typeof inNote) =>
        view?.subcategories.find(({ id }) => id === subcategory.id)?.style
      const nameOf = (view: typeof inNote) => {
        const style = subcategory.styles.find(({ id }) => id === styleOf(view))
        if (!style) return undefined
        return subcategory.ui === 'checkbox' ? 'an' : style.name
      }
      const noteStyle = styleOf(inNote)
      const removedStyle = subcategory.styles.some(({ id }) => id === noteStyle)
        ? undefined
        : noteStyle
      return { subcategory, note: nameOf(inNote), mine: nameOf(inMine), removedStyle }
    })
    const changes =
      inNote && inMine
        ? subcategories
            .filter((entry) => !entry.removedStyle && entry.note !== entry.mine)
            .map((entry) => ({
              label: entry.subcategory.name,
              note: entry.note ?? offLabel,
            }))
        : []

    return [
      {
        kind: 'category',
        id: category.id,
        title: category.name,
        status: presenceStatus(Boolean(inNote), Boolean(inMine), changes.length === 0),
        changes,
      },
      ...(inNote?.subcategories ?? [])
        .filter(({ id }) => !category.subcategories.some((subcategory) => subcategory.id === id))
        .map(({ id }): NoteMapViewRow => ({
          kind: 'category',
          id: `${category.id}-${id}`,
          title: `${category.name}: ${id}`,
          status: 'unavailable',
          changes: [],
        })),
      ...subcategories.flatMap(({ subcategory, removedStyle }): NoteMapViewRow[] =>
        removedStyle
          ? [
              {
                kind: 'category',
                id: `${category.id}-${subcategory.id}`,
                title: `${category.name} mit Stil „${removedStyle}“`,
                status: 'unavailable',
                changes: [],
              },
            ]
          : [],
      ),
    ]
  })
  const unavailable = note.categories
    .filter(({ id }) => !catalog.categoriesConfig.some((category) => category.id === id))
    .map(({ id }): NoteMapViewRow => ({
      kind: 'category',
      id,
      title: id,
      status: 'unavailable',
      changes: [],
    }))
  return [...rows, ...unavailable]
}

const itemStyleName = (item: StaticDatasetListItem, key: string | undefined) =>
  item.type === 'styleGroup'
    ? item.styles.find((style) => style.key === key)?.dataset.title
    : undefined

const compareDatasets = (note: NoteMapView, mine: NoteMapView, catalog: NoteMapViewCatalog) => {
  const rows = catalog.datasetItems.flatMap((item): NoteMapViewRow[] => {
    const keys = listItemKeys(item)
    const noteKey = activeStyleKey(note.datasets, keys)
    const mineKey = activeStyleKey(mine.datasets, keys)
    if (!noteKey && !mineKey) return []
    const status = presenceStatus(Boolean(noteKey), Boolean(mineKey), noteKey === mineKey)
    const dataset = item.type === 'styleGroup' ? item.styles[0].dataset : item.dataset
    return [
      {
        kind: 'dataset',
        id: item.key,
        title: item.fullName,
        context: dataset.categoryTitle,
        status,
        changes: status === 'different' ? [{ note: itemStyleName(item, noteKey) ?? '' }] : [],
      },
    ]
  })
  const availableKeys = new Set(catalog.datasetItems.flatMap(listItemKeys))
  const unavailable = note.datasets
    .filter((key) => !availableKeys.has(key))
    .map((key): NoteMapViewRow => ({
      kind: 'dataset',
      id: key,
      title: key,
      status: 'unavailable',
      changes: [],
    }))
  return [...rows, ...unavailable]
}

const compareBackground = (
  note: NoteMapView,
  mine: NoteMapView,
  { backgrounds }: NoteMapViewCatalog,
): NoteMapViewRow => {
  const nameOf = (id: string) => backgrounds.find((background) => background.id === id)?.name
  const noteName = nameOf(note.background)
  const equal = note.background === mine.background
  return {
    kind: 'background',
    id: 'background',
    title: 'Hintergrundkarte',
    status: equal ? 'same' : noteName ? 'different' : 'unavailable',
    changes: equal ? [] : [{ note: noteName ?? note.background }],
  }
}

const compareFilter = (
  note: NoteMapView,
  mine: NoteMapView,
  { filterDatasetNames }: NoteMapViewCatalog,
): NoteMapViewRow[] => {
  if (!note.filter && !mine.filter) return []
  const filteredDatasets = Object.keys(note.filter?.by ?? {})
    .map((id) => filterDatasetNames.get(id) ?? id)
    .join(', ')
  const status = presenceStatus(
    Boolean(note.filter),
    Boolean(mine.filter),
    isEqual(note.filter, mine.filter),
  )
  return [
    {
      kind: 'filter',
      id: 'filter',
      title: 'Filter',
      status,
      changes: note.filter ? [{ note: filteredDatasets }] : [],
    },
  ]
}

/** The view of the note against the view of the viewer, one row per switch in the sidebar. */
export const compareNoteMapView = (
  note: NoteMapView,
  mine: NoteMapView,
  catalog: NoteMapViewCatalog,
) => [
  ...compareDatasets(note, mine, catalog),
  ...compareCategories(note, mine, catalog),
  compareBackground(note, mine, catalog),
  ...compareFilter(note, mine, catalog),
]
