import { loadTrafficSignSvg } from '@osm-traffic-signs/converter'
import { Suspense, use } from 'react'
import { parseTrafficSignColumns } from '@/components/regionen/pageRegionSlug/mapData/trafficSigns/trafficSignCardImageId'
import { Img } from '@/components/shared/Img'
import { tagsTableLeadingClass } from '../tagsTableLayout'
import { TagsTableRow } from '../TagsTableRow'
import { ConditionalFormattedKey } from '../translations/ConditionalFormattedKey'
import { ConditionalFormattedValue } from '../translations/ConditionalFormattedValue'
import {
  parseTrafficSignTag,
  trafficSignCountryPrefix,
  type TrafficSignDisplayItem,
} from '../utils/trafficSignFromTag'
import { NodataFallback } from './NodataFallback'
import type { CompositTableRow } from './types'

// Loaded with React.lazy from `TagsTableRowCompositTrafficSign`: the sign converter is large and
// only needed when a feature has traffic sign tags.
export default function TrafficSignTagsTableRow({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) {
  type Signs = {
    both: ReturnType<typeof parseTrafficSignTag>
    forward: ReturnType<typeof parseTrafficSignTag>
    backward: ReturnType<typeof parseTrafficSignTag>
  }
  // A sign position of topic `trafficSigns` with signs in both directions lists them in `columns`,
  // forward first; its `traffic_sign` holds the forward signs only.
  const columns = parseTrafficSignColumns(properties.columns)
  const receivedSigns: Signs =
    columns?.length === 2
      ? {
          both: undefined,
          forward: parseTrafficSignTag(columns[0]?.s),
          backward: parseTrafficSignTag(columns[1]?.s),
        }
      : {
          both: parseTrafficSignTag(properties.traffic_sign),
          forward: parseTrafficSignTag(properties['traffic_sign:forward']),
          backward: parseTrafficSignTag(properties['traffic_sign:backward']),
        }

  const anySigns = Object.values(receivedSigns).flat().filter(Boolean).length > 0
  if (!anySigns) {
    return (
      <TagsTableRow
        key={tagKey}
        sourceId={sourceId}
        tagKey={tagKey}
        tagValue={properties[tagKey]}
      />
    )
  }

  // CASE: Show only 'both'
  if (
    receivedSigns.both &&
    receivedSigns.forward === undefined &&
    receivedSigns.backward === undefined
  ) {
    return (
      <TagsTableRow key={tagKey} sourceId={sourceId} tagKey={tagKey}>
        <Signs sourceId={sourceId} items={receivedSigns.both} />
      </TagsTableRow>
    )
  }

  // CASE: Show all variations
  return (
    <TagsTableRow key={tagKey} sourceId={sourceId} tagKey={tagKey}>
      <div className="flex flex-col gap-3">
        {receivedSigns.both && <Signs sourceId={sourceId} items={receivedSigns.both} />}
        {(receivedSigns.forward || receivedSigns.backward) && (
          <>
            <Signs
              sourceId={sourceId}
              titleTag="traffic_sign:forward"
              items={receivedSigns.forward}
            />
            <Signs
              sourceId={sourceId}
              titleTag="traffic_sign:backward"
              items={receivedSigns.backward}
            />
          </>
        )}
      </div>
    </TagsTableRow>
  )
}

function Signs({
  sourceId,
  titleTag,
  items,
}: {
  sourceId: string
  titleTag?: string
  items: TrafficSignDisplayItem[] | undefined
}) {
  const firstKey = items?.[0]?.key

  return (
    <div>
      {titleTag && (
        <strong className="font-medium">
          <ConditionalFormattedKey sourceId={sourceId} tagKey={titleTag} />:
        </strong>
      )}
      {items === undefined ? (
        <NodataFallback />
      ) : // `traffic_sign=never` is an internal sentinel used when no sign is expected
      // (for example category=cyclewayOnHighwayBetweenLanes).
      firstKey === 'none' || firstKey === 'never' ? (
        <ConditionalFormattedValue sourceId={sourceId} tagKey="traffic_sign" tagValue={firstKey} />
      ) : (
        // One sign per line, like the sign cards on the map: main sign on top, Zusatzzeichen below.
        <ul className="mt-0.5 flex flex-col gap-1.5">
          {items.map((item) => (
            <Sign key={item.key} item={item} />
          ))}
        </ul>
      )}
    </div>
  )
}

function TrafficSignImg({ osmValuePart }: { osmValuePart: string }) {
  const src = use(loadTrafficSignSvg(trafficSignCountryPrefix, osmValuePart))
  if (!src) return null
  return (
    <Img src={src} width={48} height={48} alt="" className="h-auto max-h-12 w-12 object-contain" />
  )
}

function Sign({ item }: { item: TrafficSignDisplayItem }) {
  return (
    <li className="flex items-center gap-2">
      {/* Fixed column, so the names line up also for signs without an image. */}
      <div className="flex w-12 shrink-0 justify-center">
        {item.svgName && (
          <Suspense fallback={null}>
            <TrafficSignImg osmValuePart={item.key} />
          </Suspense>
        )}
      </div>
      <p title={item.label} className={`line-clamp-2 min-w-0 break-words ${tagsTableLeadingClass}`}>
        {item.label}
      </p>
    </li>
  )
}
