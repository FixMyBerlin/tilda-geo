import { isDev } from '@/components/shared/utils/isEnv'
import { parkingTildaStreetDefaultLegends } from '../../../mapData/mapDataSubcategories/parkingTildaSharedLegends.const'
import {
  formatParkingConditionCategorySegment,
  resolveParkingConditionCategoryBase,
  resolveParkingConditionDetailToken,
  splitParkingConditionCategoryValue,
} from '../parking/parkingConditionCategorySegment'
import { parkingConditionBase, parkingConditionWeek } from '../parking/parkingConditionWeek'
import { TagsTableRow } from '../TagsTableRow'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from '../ValueDisclosure'
import { WeekChart } from '../weekChart/WeekChart'
import type { CompositTableRow } from './types'

export const tableKeyConditionCategory = 'composit_condition_category'

const format = (segment: string) =>
  formatParkingConditionCategorySegment(
    segment,
    resolveParkingConditionCategoryBase,
    resolveParkingConditionDetailToken,
  )

// The colors of the map style, by `condition_category` base; bases without a legend use its group
const LEGEND_COLORS = new Map(
  parkingTildaStreetDefaultLegends.map(({ id, style }) => [id, style.color]),
)
const LEGEND_OF_BASE: Record<string, string> = {
  assumed_private: 'private',
  maxweight: 'vehicle_restriction',
  assumed_free: 'free',
  no_standing: 'no_parking',
}
const FALLBACK_COLOR = '#4B5563'
const baseColor = (base = '') => LEGEND_COLORS.get(LEGEND_OF_BASE[base] ?? base) ?? FALLBACK_COLOR

export const TagsTableRowCompositConditionCategory = ({
  sourceId,
  tagKey,
  properties,
}: CompositTableRow) => {
  if (!properties.condition_category) return null

  const raw: string = properties.condition_category
  const items = splitParkingConditionCategoryValue(raw).map((segment) => ({
    segment,
    line: format(segment),
  }))
  const sole = items.length === 1 ? items[0] : undefined
  // Without a tag, parking on the street is free (OSM): the chart shows the times between the classes as `free`
  const rows = parkingConditionWeek(raw, { outside: 'free' })

  return (
    <TagsTableRow key={tagKey} sourceId={sourceId} tagKey="condition_category">
      <ValueDisclosure>
        <ValueDisclosureButton hasBody={rows.length > 0}>
          {sole === undefined ? (
            <ul className="list-disc pl-3">
              {items.map(({ segment, line }) => (
                <li key={segment}>
                  <span title={isDev ? segment : undefined}>{line}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span title={isDev ? raw : undefined}>{sole.line}</span>
          )}
        </ValueDisclosureButton>
        <ValueDisclosurePanel>
          <div className="pb-1">
            <WeekChart
              blocks={[{ key: 'week', rows }]}
              runStyle={({ classes }) => ({
                // The first class of `condition_category`, like the order of processing
                color: baseColor(parkingConditionBase(classes[0]!)),
                tooltip: classes.map(format).join(', '),
              })}
            />
          </div>
        </ValueDisclosurePanel>
      </ValueDisclosure>
    </TagsTableRow>
  )
}
