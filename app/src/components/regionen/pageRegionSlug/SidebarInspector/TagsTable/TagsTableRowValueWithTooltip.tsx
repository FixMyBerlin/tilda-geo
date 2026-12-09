import { useIntl } from 'react-intl'
import {
  getDescriptionForInspectorTag,
  getDescriptionFromInspectorTranslations,
} from '@/data/topicDocs/inspector'
import type { TagsTableRowProps } from './TagsTableRow'
import { ConditionalFormattedValue } from './translations/ConditionalFormattedValue'
import { renderTranslationHtml } from './translations/renderTranslationHtml'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from './ValueDisclosure'

export const TagsTableRowValueWithTooltip = ({
  sourceId,
  tagKey,
  tagValue,
  children,
}: TagsTableRowProps) => {
  const { messages } = useIntl()
  // Prefer value-level topic-doc descriptions; fall back to key-level (e.g. `length`). Static
  // datasets have no topic doc and bring their hints as `--description` translations.
  const description =
    getDescriptionForInspectorTag(sourceId, tagKey, tagValue) ??
    getDescriptionFromInspectorTranslations(messages, sourceId, tagKey, tagValue)

  const valueContent =
    tagValue != null ? (
      <ConditionalFormattedValue sourceId={sourceId} tagKey={tagKey} tagValue={tagValue} />
    ) : (
      children
    )

  if (!description) {
    return <>{valueContent}</>
  }

  return (
    <ValueDisclosure>
      <ValueDisclosureButton>
        <span>{valueContent}</span>
      </ValueDisclosureButton>
      <ValueDisclosurePanel>
        <p>{renderTranslationHtml(description)}</p>
      </ValueDisclosurePanel>
    </ValueDisclosure>
  )
}
