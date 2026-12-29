import type { MapDataCategoryConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/type'
import type { NoteMapView } from '@/server/notes/noteMapView'
import { compactMapFilterParam, type MapFilterParam } from '../../../mapFilter/mapFilterParam'

type Input = {
  categoriesConfig: MapDataCategoryConfig[]
  datasets: string[]
  background: string
  filter: MapFilterParam | undefined
}

/** The style of a subcategory that is on the map; the style `hidden` draws nothing. */
const shownStyle = (subcategory: MapDataCategoryConfig['subcategories'][number]) =>
  subcategory.styles.find((style) => style.active && style.id !== 'hidden')

/** What the map shows, reduced to what is switched on. A paused filter changes nothing, so it is left out. */
export const createNoteMapView = ({ categoriesConfig, datasets, background, filter }: Input) => {
  const activeFilter = compactMapFilterParam(filter ?? {})
  return {
    categories: categoriesConfig
      .filter((category) => category.active)
      .map((category) => ({
        id: category.id,
        subcategories: category.subcategories.flatMap((subcategory) => {
          const style = shownStyle(subcategory)
          return style ? [{ id: subcategory.id, style: style.id }] : []
        }),
      })),
    datasets,
    background,
    ...(activeFilter && !activeFilter.off && { filter: activeFilter }),
  } satisfies NoteMapView
}
