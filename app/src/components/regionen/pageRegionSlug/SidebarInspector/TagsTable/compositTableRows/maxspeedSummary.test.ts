import { describe, expect, test } from 'vitest'
import generatedTranslations from '@/data/generated/topicDocs/inspectorTranslations.gen'
import { maxspeedSummary } from './maxspeedSummary'

const translations = generatedTranslations as Record<string, string>
const label = (key: string, value: string) => translations[`atlas_roads--${key}=${value}`] ?? value
const summary = (properties: Parameters<typeof maxspeedSummary>[0]) =>
  maxspeedSummary(properties, label, (value) => String(value))

describe('maxspeedSummary', () => {
  test('shows only the speed without a second speed', () => {
    expect(summary({ maxspeed: 50 })).toEqual({
      daySpeed: '50 km/h',
      hasDaySpeed: true,
      secondSpeed: undefined,
      category: undefined,
    })
  })

  test('names the time of both speeds when they split the week', () => {
    expect(
      summary({
        maxspeed: 30,
        maxspeed_conditional: 50,
        maxspeed_conditional_category: 'night_and_weekend',
      }),
    ).toMatchObject({
      daySpeed: '30 km/h werktags tagsüber',
      secondSpeed: '50 km/h nachts und am Wochenende',
    })
    expect(
      summary({ maxspeed: 50, maxspeed_conditional: 30, maxspeed_conditional_category: 'night' }),
    ).toMatchObject({ daySpeed: '50 km/h tagsüber', secondSpeed: '30 km/h nachts' })
  })

  test('adds the direction of the second speed', () => {
    expect(
      summary({
        maxspeed: 50,
        maxspeed_conditional: 30,
        maxspeed_conditional_category: 'night',
        maxspeed_conditional_direction: 'backward',
      }).secondSpeed,
    ).toBe('30 km/h nachts, nur gegen die Linienrichtung')
    expect(
      summary({
        maxspeed: 50,
        maxspeed_conditional: 30,
        maxspeed_conditional_category: 'direction',
        maxspeed_conditional_direction: 'forward',
      }),
    ).toMatchObject({
      daySpeed: '50 km/h gegen die Linienrichtung',
      secondSpeed: '30 km/h in Linienrichtung',
    })
  })

  test('reads an empty second speed as no limit', () => {
    expect(summary({ maxspeed: 120, maxspeed_conditional_category: 'night' }).secondSpeed).toBe(
      'keine Begrenzung nachts',
    )
  })

  test('reads conditions and unreadable values', () => {
    expect(
      summary({
        maxspeed: 100,
        maxspeed_conditional: 80,
        maxspeed_conditional_category: 'weather',
      }),
    ).toMatchObject({ daySpeed: '100 km/h sonst', secondSpeed: '80 km/h bei Nässe oder Schnee' })
    expect(
      summary({ maxspeed: 50, maxspeed_conditional: 30, maxspeed_conditional_category: 'other' })
        .secondSpeed,
    ).toBe('30 km/h unter einer anderen Bedingung')
    expect(summary({ maxspeed: 50, maxspeed_conditional_category: 'invalid' }).secondSpeed).toBe(
      'Zeitliche Angabe in OSM nicht lesbar',
    )
  })

  test('shows the second speed without a day speed', () => {
    expect(
      summary({ maxspeed_conditional: 120, maxspeed_conditional_category: 'night' }),
    ).toMatchObject({
      daySpeed: 'Tagsüber keine Angabe in OSM',
      hasDaySpeed: false,
      secondSpeed: '120 km/h nachts',
    })
  })
})
