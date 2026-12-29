import { useBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBackgroundParam'
import { useCategoriesConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/useCategoriesConfig'
import { useDataParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useDataParam'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { useMapFilterParamValue } from '../../../mapFilter/useMapFilterParam'
import {
  createStaticDatasetListItems,
  listItemKeys,
} from '../../../SidebarLayerControls/StaticDatasets/staticDatasetListItems'
import { createNoteMapView } from './noteMapViewSnapshot'

/** What the map shows right now, in the form a note stores. */
export const useCurrentNoteMapView = () => {
  const { categoriesConfig } = useCategoriesConfig()
  const { dataParam } = useDataParam()
  const { backgroundParam } = useBackgroundParam()
  const filter = useMapFilterParamValue()
  const { data: regionDatasets, isPlaceholderData } = useRegionDatasetsQuery()
  const availableKeys = new Set(createStaticDatasetListItems(regionDatasets).flatMap(listItemKeys))
  return createNoteMapView({
    categoriesConfig,
    // An old link can name datasets the region no longer has; the map does not show them.
    datasets: isPlaceholderData ? dataParam : dataParam.filter((key) => availableKeys.has(key)),
    background: backgroundParam,
    filter,
  })
}
