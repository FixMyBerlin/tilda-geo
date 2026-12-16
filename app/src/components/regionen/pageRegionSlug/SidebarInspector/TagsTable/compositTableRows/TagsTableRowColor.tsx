import dompurify from 'dompurify'
import { TagsTableRow } from '../TagsTableRow'
import { ConditionalFormattedValue } from '../translations/ConditionalFormattedValue'
import type { CompositTableRow } from './types'

export const tableKeysColor = ['color', 'colours', 'surface_color']
export const TagsTableRowColor = ({ sourceId, tagKey, properties }: CompositTableRow) => {
  const values = dompurify.sanitize(properties[tagKey]).split(';').filter(Boolean)
  if (values.length === 0) {
    return <TagsTableRow sourceId={sourceId} tagKey={tagKey} tagValue={null} />
  }

  return (
    <TagsTableRow sourceId={sourceId} tagKey={tagKey}>
      <div className="flex items-center gap-2">
        {values.map((color) => (
          <div key={color} className="flex items-center gap-1.5">
            {color !== 'no' && (
              <div style={{ backgroundColor: color }} className="size-5 rounded-full" />
            )}
            {color.startsWith('#') ? (
              color
            ) : (
              <ConditionalFormattedValue sourceId={sourceId} tagKey={tagKey} tagValue={color} />
            )}
          </div>
        ))}
      </div>
    </TagsTableRow>
  )
}
