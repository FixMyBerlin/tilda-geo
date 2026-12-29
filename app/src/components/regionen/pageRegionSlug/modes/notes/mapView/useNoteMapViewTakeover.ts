import { isEqual } from 'es-toolkit'
import {
  type BackgroundParam,
  defaultBackgroundParam,
} from '@/components/regionen/pageRegionSlug/hooks/useQueryState/backgroundParam.const'
import { serialize } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/v2/serialize'
import { useRegionSearchNavigation } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useRegionSearchNavigation'
import { useRegionSlug } from '@/components/regionen/pageRegionSlug/regionUtils/useRegionSlug'
import type { NoteMapView } from '@/server/notes/noteMapView'
import {
  applyAllNoteCategories,
  applyAllNoteDatasets,
  applyNoteCategory,
  applyNoteDataset,
} from './applyNoteMapView'
import type { NoteMapViewCatalog, NoteMapViewRow } from './compareNoteMapView'
import {
  type MapViewSearch,
  useMapViewTakeover,
  useNoteMapViewActions,
} from './note-map-view-store'

/** Takes over the view of a note, whole or one row, and leads back to the own view. */
export const useNoteMapViewTakeover = (catalog: NoteMapViewCatalog) => {
  const { search, updateSearch } = useRegionSearchNavigation()
  const regionSlug = useRegionSlug()
  const takeover = useMapViewTakeover()
  const { setTakeover } = useNoteMapViewActions()

  const { config, data, bg, filter } = search
  const current: MapViewSearch = { config, data, bg, filter }

  // Once the viewer changes the map by hand, the view is their own again.
  const isOnTakenOverView = takeover !== undefined && isEqual(current, takeover.applied)

  // Pushes one history entry, so the back button of the browser undoes it too.
  const navigateTo = (view: Partial<MapViewSearch>) =>
    updateSearch({
      ...view,
      ...('data' in view && { data: view.data?.length ? view.data : undefined }),
      ...('bg' in view && { bg: view.bg === defaultBackgroundParam ? undefined : view.bg }),
    })

  const takeOver = (change: Partial<MapViewSearch>) => {
    // Several rows in a row lead back to the view before the first one.
    const previous = isOnTakenOverView ? takeover.previous : current
    setTakeover({ regionSlug, previous, applied: { ...current, ...change } })
    navigateTo(change)
  }

  const takeOverRow = (note: NoteMapView, row: NoteMapViewRow) => {
    switch (row.kind) {
      case 'category':
        return takeOver({
          config: serialize(applyNoteCategory(catalog.categoriesConfig, note, row.id)),
        })
      case 'dataset': {
        const item = catalog.datasetItems.find(({ key }) => key === row.id)
        return item && takeOver({ data: applyNoteDataset(data, note, item) })
      }
      case 'background':
        return takeOver({ bg: note.background as BackgroundParam })
      case 'filter':
        return takeOver({ filter: note.filter })
    }
  }

  const takeOverAll = (note: NoteMapView) =>
    takeOver({
      config: serialize(applyAllNoteCategories(catalog.categoriesConfig, note)),
      data: applyAllNoteDatasets(note, catalog.datasetItems),
      filter: note.filter,
      ...(catalog.backgrounds.some(({ id }) => id === note.background) && {
        bg: note.background as BackgroundParam,
      }),
    })

  const restore = () => {
    if (!takeover) return
    setTakeover(undefined)
    navigateTo(takeover.previous)
  }

  return { takeOverRow, takeOverAll, isOnTakenOverView, restore }
}
