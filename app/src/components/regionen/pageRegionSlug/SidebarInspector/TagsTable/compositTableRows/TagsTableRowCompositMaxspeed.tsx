import { lazy, Suspense } from 'react'
import { useIntl } from 'react-intl'
import { isDev } from '@/components/shared/utils/isEnv'
import { getInspectorValueTranslationKey } from '@/data/topicDocs/inspector'
import { TagsTableRow } from '../TagsTableRow'
import { ConditionalFormattedValue } from '../translations/ConditionalFormattedValue'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from '../ValueDisclosure'
import { type MaxspeedProperties, maxspeedSummary } from './maxspeedSummary'
import type { CompositTableRow } from './types'

const MaxspeedWeekChart = lazy(() => import('./MaxspeedWeekChart'))

export const tableKeyMaxspeed = 'composit_maxspeed'
export const TagsTableRowCompositMaxspeed = ({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) => {
  const intl = useIntl()
  const maxspeedProperties: MaxspeedProperties = properties
  const { maxspeed, maxspeed_conditional_category: category } = maxspeedProperties
  if (maxspeed === undefined && category === undefined) return null

  const label = (key: string, value: string) => {
    const id = getInspectorValueTranslationKey(sourceId, key, value)
    return id ? intl.formatMessage({ id, defaultMessage: value }) : value
  }
  const formatNumber = (value: number) => intl.formatNumber(value)
  const { daySpeed, hasDaySpeed, secondSpeed } = maxspeedSummary(
    maxspeedProperties,
    label,
    formatNumber,
  )
  const details = maxspeedProperties.maxspeed_details

  return (
    <TagsTableRow key={tagKey} sourceId={sourceId} tagKey="maxspeed">
      <ValueDisclosure>
        <ValueDisclosureButton hasBody={hasDaySpeed || Boolean(details)}>
          <div
            title={
              isDev
                ? `${sourceId}--maxspeed=${maxspeed} maxspeed_conditional=${maxspeedProperties.maxspeed_conditional} category=${category} direction=${maxspeedProperties.maxspeed_conditional_direction}`
                : undefined
            }
          >
            {secondSpeed ? (
              <ul className="list-disc pl-3">
                <li>{daySpeed}</li>
                <li>{secondSpeed}</li>
              </ul>
            ) : (
              daySpeed
            )}
          </div>
        </ValueDisclosureButton>
        <ValueDisclosurePanel>
          {details && (
            <Suspense>
              <MaxspeedWeekChart
                details={details}
                formatNumber={formatNumber}
                directionLabel={(direction) => label('maxspeed_conditional_direction', direction)}
              />
            </Suspense>
          )}
          {hasDaySpeed && (
            <>
              <p>
                <em>Quelle:</em>{' '}
                <ConditionalFormattedValue
                  sourceId={sourceId}
                  tagKey={'maxspeed_source'}
                  tagValue={properties.maxspeed_source}
                />
              </p>
              <p>
                <em>Genauigkeit der Quelle:</em>{' '}
                <ConditionalFormattedValue
                  sourceId={sourceId}
                  tagKey={'maxspeed_confidence'}
                  tagValue={properties.maxspeed_confidence}
                />
              </p>
            </>
          )}
        </ValueDisclosurePanel>
      </ValueDisclosure>
    </TagsTableRow>
  )
}
