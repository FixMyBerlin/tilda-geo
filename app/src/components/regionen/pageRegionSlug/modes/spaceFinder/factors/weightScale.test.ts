import { describe, expect, it } from 'vitest'
import { DEFAULT_FACTOR_TEMPLATE } from './spaceFinderDefaults'
import {
  configPointRange,
  criterionShares,
  modifierPointRange,
  weightToPoints,
} from './weightScale'

// `FactorConfig` is a passthrough schema, so `weights` is `unknown` — narrowed to the actual
// type once here for the tests.
const DEFAULT_WEIGHTS = DEFAULT_FACTOR_TEMPLATE.weights as Record<string, number>

const rounded = (shares: Record<string, number>) =>
  Object.fromEntries(Object.entries(shares).map(([key, value]) => [key, Math.round(value)]))

describe('criterionShares', () => {
  it('distributes shares in proportion to importance', () => {
    // Defaults: bike lane proximity 2 levels, ÖPNV 1 → 3 levels total. Zielorte and slope are
    // bonuses/penalties, not criteria (see modifierPointRange tests below).
    expect(rounded(criterionShares(DEFAULT_WEIGHTS))).toEqual({
      w_cyclepath: 67,
      w_transit: 33,
    })
  })

  it('sums to 100 %', () => {
    const total = Object.values(criterionShares(DEFAULT_WEIGHTS)).reduce((a, b) => a + b, 0)
    expect(total).toBeCloseTo(100)
  })

  it('ignores bonuses/penalties and criteria without weight', () => {
    const shares = criterionShares({ w_cyclepath: 0.3, w_intersection: 0.5 })
    expect(rounded(shares)).toEqual({
      w_cyclepath: 100,
      w_transit: 0,
    })
  })

  it('depends only on the ratio, not on the sum of weights', () => {
    expect(criterionShares({ w_cyclepath: 0.1, w_transit: 0.1 })).toEqual(
      criterionShares({ w_cyclepath: 0.5, w_transit: 0.5 }),
    )
  })

  it('stays at 0 when no criterion is weighted', () => {
    expect(criterionShares({ w_intersection: 0.2 }).w_cyclepath).toBe(0)
  })
})

const NEG_DIRECTIONS = { vegetation: 'negative', platz: 'positive' } as const
const POS_VEG_DIRECTIONS = { vegetation: 'positive', platz: 'positive' } as const

describe('modifierPointRange', () => {
  it('separates bonuses from penalties', () => {
    // Defaults: intersections + parking + pedestrian zones + Zielorte 10 bonus points each,
    // slope up to 10 penalty points. Squares at default weight 0 contribute nothing.
    expect(modifierPointRange(DEFAULT_WEIGHTS, NEG_DIRECTIONS)).toEqual({ plus: 40, minus: 10 })
  })

  it('counts existing facilities as a penalty', () => {
    const weights = { ...DEFAULT_WEIGHTS, w_bestand: 0.2 }
    expect(modifierPointRange(weights, NEG_DIRECTIONS)).toEqual({ plus: 40, minus: 30 })
  })

  it('applies vegetation according to the vegetation direction', () => {
    const weights = { ...DEFAULT_WEIGHTS, w_vegetation: 0.15 }
    expect(modifierPointRange(weights, NEG_DIRECTIONS)).toEqual({ plus: 40, minus: 25 })
    expect(modifierPointRange(weights, POS_VEG_DIRECTIONS)).toEqual({ plus: 55, minus: 10 })
  })

  it('applies squares according to the square direction', () => {
    const weights = { ...DEFAULT_WEIGHTS, w_platz: 0.15 }
    expect(modifierPointRange(weights, { vegetation: 'negative', platz: 'positive' })).toEqual({
      plus: 55,
      minus: 10,
    })
    expect(modifierPointRange(weights, { vegetation: 'negative', platz: 'negative' })).toEqual({
      plus: 40,
      minus: 25,
    })
  })

  it('limits the range to one group', () => {
    expect(modifierPointRange(DEFAULT_WEIGHTS, NEG_DIRECTIONS, 'bebauung')).toEqual({
      plus: 20,
      minus: 10,
    })
  })

  it('leaves out the Eigendaten weight (separate category)', () => {
    const weights = { ...DEFAULT_WEIGHTS, w_eigendaten: 0.4 }
    expect(modifierPointRange(weights, NEG_DIRECTIONS)).toEqual({ plus: 40, minus: 10 })
  })
})

describe('configPointRange', () => {
  it('drops the Tempo 30 bonus while carriageways are excluded', () => {
    const weights = { ...DEFAULT_WEIGHTS, w_tempo30: 0.2 }
    expect(configPointRange({ weights }, 'bebauung')).toEqual({ plus: 40, minus: 10 })
    expect(configPointRange({ weights, exclude_carriageways: true }, 'bebauung')).toEqual({
      plus: 20,
      minus: 10,
    })
  })
})

describe('weightToPoints', () => {
  it('caps legacy values above the slider maximum', () => {
    expect(weightToPoints(0.8)).toBe(50)
    expect(weightToPoints(undefined)).toBe(0)
  })
})
