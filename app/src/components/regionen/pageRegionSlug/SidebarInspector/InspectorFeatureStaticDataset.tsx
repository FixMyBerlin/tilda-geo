import { IntlProvider } from 'react-intl'
import { useRegionDatasetsQuery } from '@/components/regionen/pageRegionSlug/hooks/useRegionDataQueries'
import { quote } from '@/components/shared/text/Quotes'
import { mapFilterStaticId } from '../mapFilter/mapFilterStaticDatasets'
import { parseSourceKeyStaticDatasets } from '../utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'
import { regionDatasetFullName } from '../utils/staticDatasetFullName'
import { Disclosure } from './Disclosure/Disclosure'
import type { InspectorFeature } from './Inspector'
import { NoticeMapFilter } from './NoticeMapFilter'
import { TagsTable } from './TagsTable/TagsTable'
import { translations } from './TagsTable/translations/translations.const'
import { ToolsLinks } from './Tools/ToolsLinks'
import { ToolsOtherProperties } from './Tools/ToolsOtherProperties'
import { ToolsWrapper } from './Tools/ToolsWrapper'

export const InspectorFeatureStaticDataset = ({ sourceKey, feature }: InspectorFeature) => {
  const { data: regionDatasets } = useRegionDatasetsQuery()
  if (!sourceKey || !feature.properties) return null

  // The inspector config is placed on the source object
  const { sourceId, subId } = parseSourceKeyStaticDatasets(sourceKey)
  const sourceData = regionDatasets.find(
    (dataset) => dataset.id === sourceId && dataset.subId === subId,
  )

  if (!sourceData) return null
  if (!sourceData.inspector.enabled) return null

  const datasetTranslations = { ...translations, ...sourceData.inspector.translations }

  return (
    <IntlProvider messages={datasetTranslations} locale="de" defaultLocale="de">
      <Disclosure
        title={<>Statische Daten {quote(regionDatasetFullName(sourceData))}</>}
        objectId={feature.properties.osm_id}
        showLockIcon={!sourceData.public}
      >
        <p
          // oxlint-disable-next-line react/no-danger -- attribution HTML from dataset config
          dangerouslySetInnerHTML={{ __html: sourceData.attributionHtml }}
          className="border-b py-1.5 pr-2 pl-2 text-gray-400"
        />
        <NoticeMapFilter datasetId={mapFilterStaticId(sourceId)} properties={feature.properties} />
        <TagsTable
          properties={feature.properties}
          rows={sourceData.inspector.rows}
          sourceId={sourceId}
          filterDatasetId={mapFilterStaticId(sourceId)}
          relatedTildaFeaturesKeys={sourceData.inspector.relatedTildaFeatures?.keys}
        />

        <ToolsWrapper>
          <ToolsLinks
            feature={feature}
            editors={sourceData.inspector.editors}
            osmIdConfig={sourceData.osmIdConfig}
          />
          <ToolsOtherProperties feature={feature} sourceId={sourceId} />
        </ToolsWrapper>
      </Disclosure>
    </IntlProvider>
  )
}
