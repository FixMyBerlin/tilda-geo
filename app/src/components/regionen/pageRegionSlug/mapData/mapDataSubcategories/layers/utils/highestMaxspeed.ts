import type { ExpressionSpecification } from 'maplibre-gl'

// Categories of `maxspeed_conditional` that apply at some times for all vehicles
const TIME_CATEGORIES = ['night', 'night_and_weekend', 'weekend', 'day', 'other']

// Without a speed limit (`none`) the road counts as faster than every limit
const NO_LIMIT = 999

/**
 * The highest speed during the week: `maxspeed` (workdays during the day) or the second speed when it
 * applies at some times (night, weekend, some hours, dates) and is higher. Speeds for weather or vehicles
 * and in one direction (`direction`, always lower) do not count. 0 when the road has no speed. Below zoom 9 the tiles carry only
 * `maxspeed` (see `interacitvityConfiguartion.ts`), so there it is the day speed.
 */
export const highestMaxspeed: ExpressionSpecification = [
  'case',
  ['in', ['get', 'maxspeed_conditional_category'], ['literal', TIME_CATEGORIES]],
  [
    'max',
    ['to-number', ['get', 'maxspeed'], 0],
    ['to-number', ['coalesce', ['get', 'maxspeed_conditional'], NO_LIMIT]],
  ],
  ['to-number', ['get', 'maxspeed'], 0],
]
