import type { MapDataCategoryConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/type'
import type { NoteMapView } from '@/server/notes/noteMapView'
import {
  activeStyleKey,
  listItemKeys,
  selectStyle,
  type StaticDatasetListItem,
} from '../../../SidebarLayerControls/StaticDatasets/staticDatasetListItems'

type NoteCategory = NoteMapView['categories'][number]

const categoryLikeNote = (category: MapDataCategoryConfig, noteCategory: NoteCategory) => ({
  ...category,
  active: true,
  subcategories: category.subcategories.map((subcategory) => {
    const noted = noteCategory.subcategories.find(({ id }) => id === subcategory.id)?.style
    const styleId = noted ?? 'hidden'
    const canApply =
      subcategory.styles.some(({ id }) => id === styleId) ||
      // A checkbox has no style `hidden`; without an active style it is off.
      (noted === undefined && subcategory.ui === 'checkbox')
    // The style of the note no longer exists: keep what the viewer has.
    if (!canApply) return subcategory
    return {
      ...subcategory,
      styles: subcategory.styles.map((style) => ({ ...style, active: style.id === styleId })),
    }
  }),
})

/** Shows one category like the note did; the others stay. */
export const applyNoteCategory = (
  categoriesConfig: MapDataCategoryConfig[],
  note: NoteMapView,
  categoryId: string,
) =>
  categoriesConfig.map((category) => {
    const noteCategory = note.categories.find(({ id }) => id === category.id)
    return category.id === categoryId && noteCategory
      ? categoryLikeNote(category, noteCategory)
      : category
  })

/** Shows exactly the categories of the note. */
export const applyAllNoteCategories = (
  categoriesConfig: MapDataCategoryConfig[],
  note: NoteMapView,
) =>
  categoriesConfig.map((category) => {
    const noteCategory = note.categories.find(({ id }) => id === category.id)
    return noteCategory ? categoryLikeNote(category, noteCategory) : { ...category, active: false }
  })

/** Shows one dataset (or its style) like the note did; the others stay. */
export const applyNoteDataset = (
  datasets: string[],
  note: NoteMapView,
  item: StaticDatasetListItem,
) => {
  const keys = listItemKeys(item)
  const noteKey = activeStyleKey(note.datasets, keys)
  return noteKey ? selectStyle(datasets, keys, noteKey) : datasets
}

/** The datasets of the note this viewer can see. */
export const applyAllNoteDatasets = (note: NoteMapView, items: StaticDatasetListItem[]) => {
  const available = new Set(items.flatMap(listItemKeys))
  return note.datasets.filter((key) => available.has(key))
}
