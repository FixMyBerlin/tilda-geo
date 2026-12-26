import { isDev } from '@/components/shared/utils/isEnv'
import { TagsTableFilterValue } from '../TagsTableFilterValue'
import { TagsTableRow } from '../TagsTableRow'
import { ConditionalFormattedValue } from '../translations/ConditionalFormattedValue'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from '../ValueDisclosure'
import type { CompositTableRow } from './types'

export const TagsTableRowValueSourceConfidence = ({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) => {
  if (!properties[tagKey]) return null

  return (
    <TagsTableRow key={tagKey} sourceId={sourceId} tagKey={tagKey}>
      <ValueDisclosure>
        <TagsTableFilterValue tagKey={tagKey} tagValue={properties[tagKey]}>
          <ValueDisclosureButton>
            <span title={isDev ? `${sourceId}--${tagKey}=${properties[tagKey]}` : undefined}>
              <ConditionalFormattedValue
                sourceId={sourceId}
                tagKey={tagKey}
                tagValue={properties[tagKey]}
              />
            </span>
          </ValueDisclosureButton>
        </TagsTableFilterValue>
        <ValueDisclosurePanel>
          <p title={isDev ? `${sourceId}--${tagKey}=${properties[`${tagKey}_source`]}` : undefined}>
            <em>Quelle:</em>{' '}
            <ConditionalFormattedValue
              sourceId={sourceId}
              tagKey={`${tagKey}_source`}
              tagValue={properties[`${tagKey}_source`]}
            />
          </p>
          <p
            title={
              isDev ? `${sourceId}--${tagKey}=${properties[`${tagKey}_confidence`]}` : undefined
            }
          >
            <em>Genauigkeit der Quelle:</em>{' '}
            <ConditionalFormattedValue
              sourceId={sourceId}
              tagKey={`${tagKey}_confidence`}
              tagValue={properties[`${tagKey}_confidence`]}
            />
          </p>
        </ValueDisclosurePanel>
      </ValueDisclosure>
    </TagsTableRow>
  )
}
