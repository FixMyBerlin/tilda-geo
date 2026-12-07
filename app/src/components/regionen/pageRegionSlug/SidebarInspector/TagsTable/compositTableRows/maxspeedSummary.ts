// The values of the `roads` tiles, see `processing/topics/roads_bikelanes/maxspeed/`
type Direction = 'forward' | 'backward'
// Categories with a time or condition; `maxspeed` applies at the other times
type TimeCategory =
  | 'night'
  | 'night_and_weekend'
  | 'weekend'
  | 'day'
  | 'weather'
  | 'vehicle'
  | 'other'

type NoSecondSpeed = {
  maxspeed_conditional?: undefined
  maxspeed_conditional_category?: undefined
  maxspeed_conditional_direction?: undefined
}
// `maxspeed:conditional` could not be read
type InvalidSecondSpeed = {
  maxspeed_conditional?: undefined
  maxspeed_conditional_category: 'invalid'
  maxspeed_conditional_direction?: undefined
}
// One direction is always slower; `maxspeed` is the speed of the other direction
type DirectionSecondSpeed = {
  maxspeed_conditional: number
  maxspeed_conditional_category: 'direction'
  maxspeed_conditional_direction: Direction
}
type TimeSecondSpeed = {
  // Absent: no speed limit at that time, e.g. `none @ (22:00-06:00)`
  maxspeed_conditional?: number
  maxspeed_conditional_category: TimeCategory
  // Absent: the second speed applies in both directions
  maxspeed_conditional_direction?: Direction
}

export type MaxspeedProperties = {
  // Absent: OSM has no speed for workdays during the day
  maxspeed?: number
  maxspeed_details?: string
} & (NoSecondSpeed | InvalidSecondSpeed | DirectionSecondSpeed | TimeSecondSpeed)

// When `maxspeed` applies: for the categories that split the week it is the speed on workdays during
// the day, for conditions it is the speed otherwise.
const DAY_SPEED_TIME: Record<TimeCategory, string> = {
  night: 'tagsüber',
  night_and_weekend: 'werktags tagsüber',
  weekend: 'werktags',
  day: 'sonst',
  weather: 'sonst',
  vehicle: 'sonst',
  other: 'sonst',
}

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  forward: 'backward',
  backward: 'forward',
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

type Label = (key: string, value: string) => string
type FormatNumber = (value: number) => string

const speedText = (speed: number | undefined, formatNumber: FormatNumber) =>
  speed === undefined ? 'keine Begrenzung' : `${formatNumber(speed)} km/h`

/**
 * The texts of the inspector row for `maxspeed` and its second speed, e.g. `30 km/h werktags tagsüber`
 * and `50 km/h nachts und am Wochenende`. `label` translates a value with the topic docs.
 */
export const maxspeedSummary = (
  properties: MaxspeedProperties,
  label: Label,
  formatNumber: FormatNumber,
) => {
  const directionLabel = (value: Direction) =>
    lowerFirst(label('maxspeed_conditional_direction', value))

  // The second speed and when `maxspeed` applies instead
  const second = ((): { secondSpeed?: string; time?: string } => {
    switch (properties.maxspeed_conditional_category) {
      case undefined:
        return {}
      case 'invalid':
        return { secondSpeed: 'Zeitliche Angabe in OSM nicht lesbar' }
      case 'direction': {
        const direction = properties.maxspeed_conditional_direction
        return {
          secondSpeed: `${speedText(properties.maxspeed_conditional, formatNumber)} ${directionLabel(direction)}`,
          time: directionLabel(OPPOSITE_DIRECTION[direction]),
        }
      }
      case 'day':
      case 'night':
      case 'night_and_weekend':
      case 'weekend':
      case 'weather':
      case 'vehicle':
      case 'other': {
        const category = properties.maxspeed_conditional_category
        const direction = properties.maxspeed_conditional_direction
        const when = lowerFirst(label('maxspeed_conditional_category', category))
        const only = direction ? `, nur ${directionLabel(direction)}` : ''
        return {
          secondSpeed: `${speedText(properties.maxspeed_conditional, formatNumber)} ${when}${only}`,
          time: DAY_SPEED_TIME[category],
        }
      }
    }
  })()

  const { maxspeed } = properties
  const { secondSpeed, time } = second
  const hasDaySpeed = maxspeed !== undefined
  const daySpeed = hasDaySpeed
    ? [speedText(maxspeed, formatNumber), time].filter(Boolean).join(' ')
    : time
      ? `${upperFirst(time)} keine Angabe in OSM`
      : 'Keine Angabe in OSM'

  return { daySpeed, hasDaySpeed, secondSpeed, category: properties.maxspeed_conditional_category }
}
