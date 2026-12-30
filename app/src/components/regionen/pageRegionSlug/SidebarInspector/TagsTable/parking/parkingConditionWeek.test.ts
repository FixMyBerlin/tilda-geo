import { describe, expect, test } from 'vitest'
import { SLOTS_PER_DAY } from '../weekChart/weekSlots'
import { parkingConditionWeek } from './parkingConditionWeek'

const slot = (hours: number) => hours * 4

const rowsOf = (conditionCategory: string) =>
  parkingConditionWeek(conditionCategory).map(({ days, runs }) => [
    days,
    runs.map(({ from, to, value }) => [from, to, value.classes.join('; ')]),
  ])

describe('parkingConditionWeek', () => {
  test('times after , keep the days before them', () => {
    expect(rowsOf('mixed (Mo-Fr 09:00-20:00, Sa 09:00-18:00)')).toEqual([
      ['Mo–Fr', [[slot(9), slot(20), 'mixed']]],
      ['Sa', [[slot(9), slot(18), 'mixed']]],
      ['So', []],
    ])
  })

  test('reads the time group next to a detail group', () => {
    expect(rowsOf('time_limited (3 hours) (Mo-Sa 08:00-20:00)')[0]).toEqual([
      'Mo–Sa',
      [[slot(8), slot(20), 'time_limited (3 hours)']],
    ])
    expect(rowsOf('vehicle_restriction (only delivery) (Mo-Sa 07:00-20:00)')[0]![1]).toEqual([
      [slot(7), slot(20), 'vehicle_restriction (only delivery)'],
    ])
  })

  test('classes without times are left out', () => {
    expect(
      rowsOf('charging;time_limited (4 hours) (08:00-18:00);access_restriction (customers)'),
    ).toEqual([['Mo–So', [[slot(8), slot(18), 'time_limited (4 hours)']]]])
  })

  test('classes take turns in one week', () => {
    const [workdays] = rowsOf(
      'no_stopping (Mo-Fr 07:00-09:00, 15:00-18:00);mixed (Mo-Fr 09:00-15:00, 18:00-22:00, Sa 09:00-22:00)',
    )
    expect(workdays).toEqual([
      'Mo–Fr',
      [
        [slot(7), slot(9), 'no_stopping'],
        [slot(9), slot(15), 'mixed'],
        [slot(15), slot(18), 'no_stopping'],
        [slot(18), slot(22), 'mixed'],
      ],
    ])
  })

  test('a slot holds all classes that apply', () => {
    expect(rowsOf('mixed (09:00-24:00);residents (09:00-24:00)')).toEqual([
      ['Mo–So', [[slot(9), SLOTS_PER_DAY, 'mixed; residents']]],
    ])
  })

  test('holidays off', () => {
    expect(rowsOf('loading (Mo-Sa 09:00-15:00, PH off)').map(([days]) => days)).toEqual([
      'Mo–Sa',
      'So, Feiertag',
    ])
  })

  test('has no rows without times it can draw', () => {
    expect(rowsOf('mixed (except Mo-Sa 00:00-09:00, Su, residents)')).toEqual([])
    expect(rowsOf('access_restriction (no, Tu 15:00-18:00)')).toEqual([])
    expect(rowsOf('no_parking (Mar-Oct 08:00-18:00)')).toEqual([])
    expect(rowsOf('paid')).toEqual([])
    expect(rowsOf('')).toEqual([])
  })

  test('fills the times between the classes with the outside class', () => {
    const rows = parkingConditionWeek('no_stopping (Mo-Fr 07:00-09:00)', { outside: 'free' })
    expect(
      rows.map(({ days, runs }) => [
        days,
        runs.map(({ from, to, value }) => [from, to, value.classes.join('; ')]),
      ]),
    ).toEqual([
      [
        'Mo–Fr',
        [
          [0, slot(7), 'free'],
          [slot(7), slot(9), 'no_stopping'],
          [slot(9), SLOTS_PER_DAY, 'free'],
        ],
      ],
      ['Sa, So', [[0, SLOTS_PER_DAY, 'free']]],
    ])
  })

  test('fills nothing when a class has no times', () => {
    const rows = parkingConditionWeek('charging;no_stopping (Mo-Fr 07:00-09:00)', {
      outside: 'free',
    })
    expect(rows[0]!.runs.map(({ value }) => value.classes.join('; '))).toEqual(['no_stopping'])
  })
})
