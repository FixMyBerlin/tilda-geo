import { describe, expect, test } from 'vitest'
import { trafficSignZoneTitle } from './trafficSignZones'

describe('trafficSignZoneTitle', () => {
  test('names a zone by its class', () => {
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'speed', zone_value: '30' })).toBe(
      'Tempo-30-Zone',
    )
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'speed' })).toBe('Tempo-Zone')
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'bicycle' })).toBe('Fahrradzone')
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'living' })).toBe(
      'Verkehrsberuhigter Bereich',
    )
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'pedestrian' })).toBe('Fußgängerzone')
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'parking', zone_value: 'A' })).toBe(
      'Parkzone: A',
    )
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'parking' })).toBe('Parkzone')
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'parking', zone_value: 'yes' })).toBe(
      'Parkzone',
    )
  })

  test('a speed zone assumed from a maxspeed is marked as assumed', () => {
    expect(
      trafficSignZoneTitle({
        kind: 'zone',
        zone_class: 'speed',
        zone_value: '30',
        zone_source: 'maxspeed',
      }),
    ).toBe('Tempo-30-Zone (vermutet)')
    expect(
      trafficSignZoneTitle({ kind: 'zone', zone_class: 'speed', zone_source: 'maxspeed' }),
    ).toBe('Tempo-Zone (vermutet)')
  })

  test('a tagged zone is not marked, whether it has a zone_source or not', () => {
    expect(
      trafficSignZoneTitle({
        kind: 'zone',
        zone_class: 'speed',
        zone_value: '30',
        zone_source: 'tag',
      }),
    ).toBe('Tempo-30-Zone')
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'speed', zone_value: '30' })).toBe(
      'Tempo-30-Zone',
    )
  })

  test('a gap is named as a gap, whatever its class', () => {
    expect(trafficSignZoneTitle({ kind: 'gap', zone_class: 'speed', zone_value: 30 })).toBe(
      'Lücke in der Zone',
    )
  })

  test('an unknown class falls back to a generic title', () => {
    expect(trafficSignZoneTitle({ kind: 'zone', zone_class: 'something_new' })).toBe('Zone')
  })

  test('a candidate names the zone it may belong to', () => {
    expect(
      trafficSignZoneTitle({
        kind: 'candidate',
        zone_class: 'speed',
        zone_value: '30',
        zone_source: 'maxspeed',
      }),
    ).toBe('Kandidat für eine Tempo-30-Zone')
  })
})
