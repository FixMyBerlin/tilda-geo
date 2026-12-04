import { describe, expect, test } from 'vitest'
import { parseFeaturesParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useFeaturesParam/featuresParamCodec'
import { buildFeatureLink, pickFeature } from './mapDatasetFeatureLink.server'

const line = (featureId: string, ri: string) => ({
  type: 'Feature' as const,
  id: 1,
  properties: { _feature_id: featureId, element_nr: featureId.split('-')[0], ri },
  geometry: {
    type: 'LineString' as const,
    coordinates: [
      [13.4, 52.5],
      [13.41, 52.51],
    ],
  },
})
const features = [line('0003_0124.01-0', '0'), line('0003_0124.01-1', '1')]

describe('pickFeature', () => {
  test('by featureId through _feature_id', () => {
    expect(pickFeature(features, true, { featureId: '0003_0124.01-1' })).toBe(features[1])
  })

  test('by properties, string compare', () => {
    expect(pickFeature(features, true, { properties: { ri: 0 } })).toBe(features[0])
  })

  test('hash ids without featureIdKeys', () => {
    expect(pickFeature([{ ...line('x', '0'), id: 42 }], false, { featureId: '42' }).id).toBe(42)
  })

  test('several matches name the ids', () => {
    expect(() =>
      pickFeature(features, true, { properties: { element_nr: '0003_0124.01' } }),
    ).toThrow('2 features match, narrow the properties. First ids: 0003_0124.01-0, 0003_0124.01-1')
  })

  test('needs a filter', () => {
    expect(() => pickFeature(features, true, {})).toThrow('Pass featureId or properties')
  })
})

describe('buildFeatureLink', () => {
  test('the link round-trips through the app codec', () => {
    const url = new URL(
      buildFeatureLink({
        origin: 'https://tilda-geo.de',
        regionSlug: 'infravelo',
        uploadSlug: 'infravelo-b',
        subId: 'ren',
        feature: line('0003_0124.01-0', '0'),
        stable: true,
      }),
    )
    expect(url.pathname).toBe('/regionen/infravelo')
    expect(url.searchParams.get('data')).toBe('infravelo-b--ren')
    expect(url.searchParams.get('v')).toMatch(/^\d+$/)
    expect(url.searchParams.get('map')).toMatch(/^\d+(\.\d+)?\/52\.505\d*\/13\.405\d*$/)
    const [parsed] = parseFeaturesParam(url.searchParams.get('f') ?? '')
    expect(parsed?.id).toBe('0003_0124.01-0')
    expect(parsed?.coordinates).toEqual([13.4, 52.5, 13.41, 52.51])
  })
})
