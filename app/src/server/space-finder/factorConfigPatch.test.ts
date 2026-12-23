import { describe, expect, test } from 'vitest'
import { DEFAULT_FACTOR_TEMPLATE } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/spaceFinderDefaults'
import { applyFactorConfigPatch, FactorConfigPatchSchema } from './factorConfigPatch'
import { stripAutoSaettigung } from './mergeFactorConfig'

const accepts = (patch: unknown) => FactorConfigPatchSchema.safeParse(patch).success

describe('FactorConfigPatchSchema', () => {
  test('accepts the values of the default template', () => {
    const {
      name: _n,
      h3_resolution: _h,
      dem_source: _d,
      cir_source: _c,
      ...rest
    } = DEFAULT_FACTOR_TEMPLATE
    expect(FactorConfigPatchSchema.parse(rest)).toEqual(rest)
  })

  test('rejects unknown fields and weights', () => {
    expect(accepts({ weights: { w_cycleway: 0.2 } })).toBe(false)
    expect(accepts({ study_area: {} })).toBe(false)
  })

  test('criteria go up to 1, modifiers up to 0.5 like the sliders', () => {
    expect(accepts({ weights: { w_cyclepath: 1, w_parken: 0.5 } })).toBe(true)
    expect(accepts({ weights: { w_parken: 0.6 } })).toBe(false)
  })

  test('shares need all categories and a sum of 100', () => {
    expect(accepts({ oepnv_category_shares: { ÖPNV: 70, Bikesharing: 30 } })).toBe(true)
    expect(accepts({ oepnv_category_shares: { ÖPNV: 70, Bikesharing: 40 } })).toBe(false)
    expect(accepts({ oepnv_category_shares: { ÖPNV: 100 } })).toBe(false)
  })
})

describe('applyFactorConfigPatch', () => {
  const base = {
    weights: { w_cyclepath: 0.2, w_slope: 0.1 },
    eigendaten_weights: { d1: 0.1, d2: 0.2 },
    parken_radius_m: 15,
    bewohnerbedarf_saettigung_ew: 40,
    bewohnerbedarf_saettigung_auto: true,
  }
  const datasets = [{ id: 'd1' }, { id: 'd2' }]

  test('merges weights per key and keeps everything else', () => {
    const next = applyFactorConfigPatch(
      base,
      { weights: { w_slope: 0 }, eigendaten_weights: { d2: 0.5 } },
      datasets,
    )
    expect(next).toEqual({
      ...base,
      weights: { w_cyclepath: 0.2, w_slope: 0 },
      eigendaten_weights: { d1: 0.1, d2: 0.5 },
    })
  })

  test('rejects a strength for a dataset the area does not have', () => {
    expect(() =>
      applyFactorConfigPatch(base, { eigendaten_weights: { d9: 0.1 } }, datasets),
    ).toThrow('d9')
  })

  test('the census suggestion stays automatic until a value is set, null resets it', () => {
    const stored = (patch: Parameters<typeof applyFactorConfigPatch>[1], from = base) =>
      stripAutoSaettigung(applyFactorConfigPatch(from, patch, datasets))
        .bewohnerbedarf_saettigung_ew
    expect(stored({ parken_radius_m: 10 })).toBeUndefined()
    expect(stored({ bewohnerbedarf_saettigung_ew: 55 })).toBe(55)
    const manual = { ...base, bewohnerbedarf_saettigung_auto: false }
    expect(stored({}, manual)).toBe(40)
    expect(stored({ bewohnerbedarf_saettigung_ew: null }, manual)).toBeUndefined()
  })
})
