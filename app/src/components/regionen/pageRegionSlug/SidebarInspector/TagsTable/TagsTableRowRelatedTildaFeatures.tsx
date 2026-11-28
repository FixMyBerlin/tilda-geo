import { useState } from 'react'
import { Link } from '@/components/shared/links/Link'
import { getOsmUrl } from '@/components/shared/utils/getOsmUrl'
import { parseTildaFeatureIds } from '../../inspectorHighlight/tildaFeatures'
import { useInspectorHighlightHover } from '../../inspectorHighlight/useInspectorHighlight'
import type { CompositTableRow } from './compositTableRows/types'
import { TagsTableRow } from './TagsTableRow'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from './ValueDisclosure'

const VISIBLE_LINKS = 10

/**
 * A property with TILDA feature ids (`inspector.relatedTildaFeatures` of a static dataset), shown
 * as links to the OSM elements. Hovering a link highlights the features of that element on the
 * visible TILDA layers; the space around the links does not highlight anything.
 */
export const TagsTableRowRelatedTildaFeatures = ({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) => {
  const highlightHover = useInspectorHighlightHover()
  const [showAll, setShowAll] = useState(false)
  const elements = parseTildaFeatureIds(properties[tagKey])

  if (elements.length === 0) {
    return (
      <TagsTableRow sourceId={sourceId} tagKey={tagKey} tagValue={properties[tagKey] ?? null} />
    )
  }

  const visibleElements = showAll ? elements : elements.slice(0, VISIBLE_LINKS)
  const hiddenCount = elements.length - visibleElements.length
  const canCollapse = elements.length > VISIBLE_LINKS

  return (
    <TagsTableRow sourceId={sourceId} tagKey={tagKey}>
      <div>
        <ValueDisclosure>
          <ValueDisclosureButton>
            <p className="text-xs text-gray-400">
              {elements.length === 1 ? '1 OSM-Element' : `${elements.length} OSM-Elemente`}
            </p>
          </ValueDisclosureButton>
          <ValueDisclosurePanel>
            <p>
              Diese OSM-Elemente gehören zum ausgewählten Abschnitt: Der Netzabgleich hat sie ihm
              zugeordnet. Die Liste hilft, seine Werte in den Daten nachzuvollziehen.
            </p>
            <p>
              Wenn Sie mit der Maus über einen Eintrag fahren, hebt die Karte das Element hervor.
              Das geht nur, wenn es in den Kartendaten gerade sichtbar ist, was nicht immer der Fall
              ist. Der Link zu OpenStreetMap zeigt die Rohdaten.
            </p>
          </ValueDisclosurePanel>
        </ValueDisclosure>
        {/* One element per line without gaps, like the route relations */}
        <ul>
          {visibleElements.map(({ osmType, osmId, featureIds }) => (
            <li key={`${osmType}/${osmId}`}>
              <Link
                blank
                href={getOsmUrl(`/${osmType}/${osmId}`)}
                {...highlightHover({ type: 'tildaFeatures', featureIds })}
              >
                {osmType}/{osmId}
              </Link>
            </li>
          ))}
        </ul>
        {canCollapse && (
          <button
            type="button"
            className="mt-0.5 cursor-pointer text-xs text-gray-400 underline hover:text-gray-900"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? 'Weniger anzeigen' : `${hiddenCount} weitere anzeigen`}
          </button>
        )}
      </div>
    </TagsTableRow>
  )
}
