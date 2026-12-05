import { twJoin } from 'tailwind-merge'
import type { SourcesId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import { parseMarkdownKey } from '@/components/shared/text/markdownKey'
import type { InspectorFeatureProperty } from '../Inspector'
import type { InspectorCharts } from './charts/inspectorChart.schema'
import { TagsTableRowChart } from './charts/TagsTableRowChart'
import { TagsTableRowColor, tableKeysColor } from './compositTableRows/TagsTableRowColor'
import {
  TagsTableRowCompositConditionCategory,
  tableKeyConditionCategory,
} from './compositTableRows/TagsTableRowCompositConditionCategory'
import {
  TagsTableRowCompositMapillary,
  tableKeyMapillary,
} from './compositTableRows/TagsTableRowCompositMapillary'
import {
  TagsTableRowCompositMaxspeed,
  tableKeyMaxspeed,
} from './compositTableRows/TagsTableRowCompositMaxspeed'
import {
  TagsTableRowCompositParentHighway,
  tableKeyHighway,
} from './compositTableRows/TagsTableRowCompositParentHighway'
import {
  TagsTableRowCompositRoadBikelanes,
  tableKeyRoadBikelanes,
} from './compositTableRows/TagsTableRowCompositRoadBikelanes'
import {
  TagsTableRowCompositRouteRelations,
  tableKeyRouteRelations,
} from './compositTableRows/TagsTableRowCompositRouteRelations'
import {
  TagsTableRowCompositSurfaceSmoothness,
  tableKeySurfaceSmoothness,
} from './compositTableRows/TagsTableRowCompositSurfaceSmoothness'
import {
  TagsTableRowCompositTrafficSign,
  tableKeyTrafficSign,
} from './compositTableRows/TagsTableRowCompositTrafficSign'
import {
  TagsTableRowCompositTrassencoutSurveyResponse,
  tableKeyTrassencoutSurveyResponse,
} from './compositTableRows/TagsTableRowCompositTrassencoutSurveyResponse'
import {
  TagsTableRowDescription,
  tableKeyDescription,
} from './compositTableRows/TagsTableRowDescription'
import { TagsTableRowlifecycle } from './compositTableRows/TagsTableRowLifecycle'
import { TagsTableRowValueSourceConfidence } from './compositTableRows/TagsTableRowValueSourceConfidence'
import { TagsTableRowWebsite, tableKeyWebsite } from './compositTableRows/TagsTableRowWebsite'
import { TagsTableRowWikipedia, tableKeyWikipedia } from './compositTableRows/TagsTableRowWikipedia'
import {
  tagsTableBodyClass,
  tagsTableClass,
  tagsTableContainerClass,
  tagsTableLeadingClass,
} from './tagsTableLayout'
import { TagsTableRow } from './TagsTableRow'
import { TagsTableRowMarkdown } from './TagsTableRowMarkdown'
import { TagsTableRowRelatedTildaFeatures } from './TagsTableRowRelatedTildaFeatures'
import { cleanKey, KEY_IF_PRESENCE } from './utils/cleanKey'

type Props = {
  properties: InspectorFeatureProperty
  sourceDocumentedKeys: string[] | undefined | false
  sourceId: SourcesId | string // string = StaticDatasetsIds
  charts?: InspectorCharts
  /** Properties with TILDA feature ids, see `inspector.relatedTildaFeatures`. Without `description` the row explains the network matching. */
  relatedTildaFeatures?: { key: string; description?: string }[]
}

export const TagsTable = ({
  properties,
  sourceDocumentedKeys,
  sourceId,
  charts,
  relatedTildaFeatures,
}: Props) => {
  const keys = sourceDocumentedKeys === false ? Object.keys(properties) : sourceDocumentedKeys

  return (
    <div className={tagsTableContainerClass}>
      <table className={tagsTableClass}>
        <thead className="sr-only">
          <tr>
            <th
              scope="col"
              className={twJoin(
                'py-1.5 pr-2 pl-2 text-left text-sm',
                tagsTableLeadingClass,
                'font-semibold text-gray-900',
              )}
            >
              Schlüssel
            </th>
            <th
              scope="col"
              className={twJoin(
                'px-2 py-1.5 text-left text-sm',
                tagsTableLeadingClass,
                'font-semibold text-gray-900',
              )}
            >
              Wert
            </th>
          </tr>
        </thead>
        <tbody className={tagsTableBodyClass}>
          <TagsTableRowlifecycle
            key="lifecycle"
            sourceId={sourceId}
            tagKey="lifecycle"
            properties={properties}
          />

          {keys?.map((key) => {
            const cleanedKey = cleanKey(key)
            // Hide all properties that should only be shown if a value is present.
            if (key.includes(KEY_IF_PRESENCE) && !properties[cleanedKey]) return null

            const related = relatedTildaFeatures?.find((entry) => entry.key === cleanedKey)
            if (related) {
              return (
                <TagsTableRowRelatedTildaFeatures
                  key={cleanedKey}
                  sourceId={sourceId}
                  tagKey={cleanedKey}
                  properties={properties}
                  description={related.description}
                />
              )
            }

            const chart = charts?.[cleanedKey]
            if (chart) {
              return (
                <TagsTableRowChart
                  key={cleanedKey}
                  sourceId={sourceId}
                  tagKey={key}
                  properties={properties}
                  chart={chart}
                />
              )
            }

            // Handle _composit_ table rows and default case
            switch (cleanedKey) {
              case tableKeyHighway: {
                return (
                  <TagsTableRowCompositParentHighway
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeySurfaceSmoothness: {
                return (
                  <TagsTableRowCompositSurfaceSmoothness
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyConditionCategory: {
                return (
                  <TagsTableRowCompositConditionCategory
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyRoadBikelanes: {
                return (
                  <TagsTableRowCompositRoadBikelanes
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyMaxspeed: {
                return (
                  <TagsTableRowCompositMaxspeed
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyMapillary: {
                return (
                  <TagsTableRowCompositMapillary
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyRouteRelations: {
                return (
                  <TagsTableRowCompositRouteRelations
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyDescription: {
                return (
                  <TagsTableRowDescription
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyWebsite: {
                return (
                  <TagsTableRowWebsite
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyWikipedia: {
                return (
                  <TagsTableRowWikipedia
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={key}
                    properties={properties}
                  />
                )
              }
              case tableKeyTrafficSign: {
                return (
                  <TagsTableRowCompositTrafficSign
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    properties={properties}
                  />
                )
              }
              case tableKeyTrassencoutSurveyResponse: {
                return (
                  <TagsTableRowCompositTrassencoutSurveyResponse
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={key}
                    properties={properties}
                  />
                )
              }
              default: {
                if (tableKeysColor.includes(cleanedKey)) {
                  return (
                    <TagsTableRowColor
                      key={cleanedKey}
                      sourceId={sourceId}
                      tagKey={key}
                      properties={properties}
                    />
                  )
                }

                // Whenever we have a `foo_source` or `foo_confidence` (or both) in addition to `foo`, we render this variation
                if (
                  properties[cleanedKey] &&
                  (properties[`${cleanedKey}_source`] || properties[`${cleanedKey}_confidence`])
                ) {
                  return (
                    <TagsTableRowValueSourceConfidence
                      key={cleanedKey}
                      sourceId={sourceId}
                      tagKey={key}
                      properties={properties}
                    />
                  )
                }

                const value = properties[cleanedKey]
                if (parseMarkdownKey(cleanedKey).isMarkdown && value) {
                  return (
                    <TagsTableRowMarkdown
                      key={cleanedKey}
                      sourceId={sourceId}
                      tagKey={cleanedKey}
                      markdown={value}
                    />
                  )
                }

                return (
                  <TagsTableRow
                    key={cleanedKey}
                    sourceId={sourceId}
                    tagKey={cleanedKey}
                    tagValue={properties[cleanedKey]}
                  />
                )
              }
            }
          })}
        </tbody>
      </table>
    </div>
  )
}
