import { defaultBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/backgroundParam.const'
import { useCategoriesConfig } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/useCategoriesConfig'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { useRegion } from '@/components/regionen/pageRegionSlug/regionUtils/useRegion'
import { useRegionBackgrounds } from '../../../background/useRegionBackgrounds'
import { mapFilterTablesForCategories } from '../../../mapFilter/mapFilterDatasets.const'
import { mapFilterStaticDatasets } from '../../../mapFilter/mapFilterStaticDatasets'
import { createStaticDatasetListItems } from '../../../SidebarLayerControls/StaticDatasets/staticDatasetListItems'

/** Everything this viewer can switch on in the region, with the names of the sidebar. */
export const useNoteMapViewCatalog = () => {
  const { categoriesConfig } = useCategoriesConfig()
  const { data: regionDatasets, isPlaceholderData } = useRegionDatasetsQuery()
  const backgrounds = useRegionBackgrounds()
  const region = useRegion()

  return {
    // The placeholder is an empty list; against it every dataset of the note would look unavailable.
    isLoading: isPlaceholderData,
    catalog: {
      categoriesConfig,
      datasetItems: createStaticDatasetListItems(regionDatasets),
      backgrounds: [{ id: defaultBackgroundParam, name: 'Standard' }, ...backgrounds],
      filterDatasetNames: new Map([
        ...mapFilterTablesForCategories(region.categories).map(
          ({ table, name }) => [table, name] as const,
        ),
        ...mapFilterStaticDatasets(regionDatasets).map(({ id, name }) => [id, name] as const),
      ]),
    },
  }
}
