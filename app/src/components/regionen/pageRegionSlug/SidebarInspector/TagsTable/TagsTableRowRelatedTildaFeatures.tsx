import { useState } from 'react'
import { getOsmUrl } from '@/components/shared/utils/getOsmUrl'
import { useMapFilterPatchOnMap } from '../../mapFilter/useMapFilterPatch'
import type { CompositTableRow } from './compositTableRows/types'
import { TagsTableFilterEntry } from './TagsTableFilterEntry'
import { TagsTableRow } from './TagsTableRow'
import { parseTildaFeatureIds } from './utils/parseTildaFeatureIds'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from './ValueDisclosure'

const VISIBLE_LINKS = 10

/**
 * A property with TILDA feature ids (`inspector.relatedTildaFeatures` of a static dataset), one entry
 * per OSM element with a link to OSM. An entry filters the map by the feature ids of its element
 * (`id`) on every TILDA table on the map: hovering previews it, a click keeps it.
 */
export const TagsTableRowRelatedTildaFeatures = ({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) => {
  const patchOnMap = useMapFilterPatchOnMap()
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
              Wenn Sie mit der Maus über einen Eintrag fahren, zeigt die Karte nur dieses Element
              und die übrigen Daten grau. Ein Klick behält das als Filter, bis Sie ihn wieder lösen.
              Das geht nur, wenn das Element in den Kartendaten gerade sichtbar ist. Der Link zu
              OpenStreetMap zeigt die Rohdaten.
            </p>
          </ValueDisclosurePanel>
        </ValueDisclosure>
        {/* One element per line without gaps, like the route relations */}
        <ul>
          {visibleElements.map(({ osmType, osmId, featureIds }) => (
            <li key={`${osmType}/${osmId}`}>
              <TagsTableFilterEntry
                patch={patchOnMap('id', featureIds)}
                osmHref={getOsmUrl(`/${osmType}/${osmId}`)}
              >
                {osmType}/{osmId}
              </TagsTableFilterEntry>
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
