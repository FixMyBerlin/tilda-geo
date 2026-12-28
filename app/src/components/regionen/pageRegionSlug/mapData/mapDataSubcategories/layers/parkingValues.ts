/**
 * The values per color of the parking styles; the legend entries filter by the same lists. The
 * styles draw the last list of `conditions` and `kinds` in the color for all other values.
 */

/**
 * Values of `condition_category_primary`.
 * KEEP IN SYNC: every value from `processing/topics/parking/helper/condition_category_primary.lua`
 * needs to be here. The priority order lives in that Lua file; the order here does not matter.
 */
export const parkingConditions = {
  noStopping: ['no_stopping'],
  busLane: ['bus_lane'],
  noParking: ['no_parking'],
  disabledPrivate: ['disabled_private'],
  disabled: ['disabled'],
  loading: ['loading'],
  charging: ['charging'],
  taxi: ['taxi'],
  carSharing: ['car_sharing'],
  private: ['private', 'assumed_private'],
  vehicleRestriction: ['vehicle_restriction', 'maxweight'],
  accessRestriction: ['access_restriction'],
  mixed: ['mixed'],
  residents: ['residents'],
  paid: ['paid'],
  timeLimited: ['time_limited'],
  free: ['free', 'assumed_free'],
  unspecified: ['unspecified', 'default', 'invalid', 'no_standing'],
}

/** Values of `surface`. */
export const parkingSurfaces = {
  soft: [
    'ground',
    'grass_paver',
    'compacted',
    'grass',
    'fine_gravel',
    'gravel',
    'sand',
    'unpaved',
    'woodchips',
  ],
  semi: [
    'sett',
    'paving_stones',
    'large_sett',
    'mosaic_sett',
    'pebblestone',
    'small_sett',
    'stone',
  ],
  hard: [
    'concrete',
    'concrete:plates',
    'asphalt',
    'bricks',
    'metal',
    'metal_grid',
    'paved',
    'plastic',
    'rubber',
    'wood',
  ],
  uncategorized: ['concrete:lanes', 'paving_stones:lanes'],
}

/** Values of `parking` along the street. */
export const parkingKinds = {
  streetSide: ['street_side'],
  shoulder: ['shoulder'],
  halfOnKerb: ['half_on_kerb'],
  onKerb: ['on_kerb'],
  other: [
    'lane',
    'separate',
    'yes',
    'no',
    'no_parking',
    'no_stopping',
    'no_standing',
    'missing',
    'not_expected',
  ],
}

/** Values of `category` off the street. */
export const parkingOffStreetCategories = {
  multiStorey: ['multi-storey'],
  underground: ['underground'],
  garage: ['garage', 'carport'],
  outside: ['outside'],
}
