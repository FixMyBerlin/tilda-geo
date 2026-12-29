import { FormattedMessage, IntlProvider } from 'react-intl'
import { getSourceData } from '@/components/regionen/pageRegionSlug/mapData/utils/getMapDataUtils'
import { getTopicDocTitle } from '@/data/topicDocs/inspector'
import { parseSourceKeyTilda } from '../utils/sourceKeyUtils/sourceKeyUtilsTilda'
import { Disclosure } from './Disclosure/Disclosure'
import type { InspectorFeature } from './Inspector'
import { NoticeMaproulette } from './InspectorFeatureSource/NoticeMaproulette'
import { NoticeTransformedGeometry } from './InspectorFeatureSource/NoticeTransformedGeometry'
import { NoticeMapFilter } from './NoticeMapFilter'
import { TagsTable } from './TagsTable/TagsTable'
import { translations } from './TagsTable/translations/translations.const'
import { extractOsmTypeIdByConfig } from './Tools/osmUrls/extractOsmTypeIdByConfig'
import { osmTypeIdString } from './Tools/osmUrls/osmUrls'
import { ToolsLinks } from './Tools/ToolsLinks'
import { ToolsOtherProperties } from './Tools/ToolsOtherProperties'
import { ToolsWrapper } from './Tools/ToolsWrapper'

export const InspectorFeatureTilda = ({ sourceKey, feature }: InspectorFeature) => {
  const { geometry, properties } = feature
  const sourceId = sourceKey ? parseSourceKeyTilda(sourceKey).sourceId : ''
  const sourceData = sourceId ? getSourceData(sourceId) : null
  const { osmType, osmId } =
    properties && sourceData
      ? extractOsmTypeIdByConfig(properties, sourceData.osmIdConfig)
      : { osmType: undefined, osmId: undefined }
  const osmTypeId = osmType && osmId ? osmTypeIdString(osmType, osmId) : undefined

  if (!sourceKey || !properties) return null
  if (!sourceData?.inspector.enabled) return null
  if (!sourceId) return null

  // By table first: a source with several tables has only one title.
  const title = getTopicDocTitle(feature.sourceLayer ?? '') ?? (
    <FormattedMessage id={`${sourceId}--title`} />
  )

  return (
    <IntlProvider messages={translations} locale="de" defaultLocale="de">
      <Disclosure title={title} objectId={osmTypeId}>
        {/* Takes no space when empty; `pb-2` spaces the notices from the table */}
        <div className="pb-2 empty:hidden">
          <NoticeTransformedGeometry sourceId={sourceId} properties={properties} />
          <NoticeMaproulette
            sourceId={sourceId}
            osmTypeIdString={osmTypeId}
            kind={properties?.category || properties?.road}
            properties={properties}
            geometry={geometry}
          />
        </div>

        <NoticeMapFilter datasetId={feature.sourceLayer} properties={properties} />
        <TagsTable
          properties={properties}
          rows={sourceData.inspector.rows}
          sourceId={sourceId}
          filterDatasetId={feature.sourceLayer}
        />

        {/* <Verification properties={properties} sourceId={sourceId} /> */}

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
