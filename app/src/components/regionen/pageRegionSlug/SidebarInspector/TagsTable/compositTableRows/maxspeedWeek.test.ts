import { describe, expect, test } from 'vitest'
import { SLOTS_PER_DAY, type WeekRow } from '../weekChart/weekSlots'
import { type MaxspeedEntry, maxspeedWeek } from './maxspeedWeek'

const slot = (hours: number) => hours * 4
const DAY_END = SLOTS_PER_DAY
// The runs with the speed and entry of their value
const plain = (rows: WeekRow<MaxspeedEntry>[]) =>
  rows.map(({ days, runs }) => ({
    days,
    runs: runs.map(({ from, to, value }) => ({ from, to, speed: value.speed, entry: value.entry })),
  }))

describe('maxspeedWeek', () => {
  test('one speed is one row for the whole week', () => {
    const week = maxspeedWeek('50')
    expect(week.directions.map(({ direction }) => direction)).toEqual([undefined])
    expect(plain(week.directions[0]!.rows)).toEqual([
      { days: 'Mo–So', runs: [{ from: 0, to: DAY_END, speed: 50, entry: '50' }] },
    ])
    expect(week.conditions).toEqual([])
  })

  test('a workday rule splits the week into workdays and the rest', () => {
    const rows = plain(maxspeedWeek('50; 30 (Mo-Fr 07:00-17:00)').directions[0]!.rows)
    expect(rows.map(({ days }) => days)).toEqual(['Mo–Fr', 'Sa, So'])
    expect(rows[0]!.runs).toEqual([
      { from: 0, to: slot(7), speed: 50, entry: '50' },
      { from: slot(7), to: slot(17), speed: 30, entry: '30 (Mo-Fr 07:00-17:00)' },
      { from: slot(17), to: DAY_END, speed: 50, entry: '50' },
    ])
  })

  test('a night rule runs over midnight into the next morning', () => {
    const rows = plain(maxspeedWeek('50; 30 (22:00-06:00)').directions[0]!.rows)
    expect(rows).toHaveLength(1)
    expect(rows[0]!.runs.map(({ from, to, speed }) => [from, to, speed])).toEqual([
      [0, slot(6), 30],
      [slot(6), slot(22), 50],
      [slot(22), DAY_END, 30],
    ])
  })

  test('times without days take the days before them', () => {
    const rows = plain(maxspeedWeek('50; 30 (Mo-Fr 07:00-08:00,13:00-15:00)').directions[0]!.rows)
    expect(rows[0]!.runs.filter(({ speed }) => speed === 30)).toHaveLength(2)
    expect(rows[1]!.runs).toHaveLength(1)
  })

  test('directions get a week each, conditions are listed apart', () => {
    const week = maxspeedWeek('forward 30;backward 50;backward 30 (22:00-06:00); 40 (wet)')
    expect(week.directions.map(({ direction }) => direction)).toEqual(['forward', 'backward'])
    expect(plain(week.directions[0]!.rows)[0]!.runs).toEqual([
      { from: 0, to: DAY_END, speed: 30, entry: 'forward 30' },
    ])
    expect(week.conditions).toEqual([{ direction: undefined, speed: 40, condition: 'wet' }])
  })

  test('leaves the time without a speed empty', () => {
    const rows = plain(maxspeedWeek('60 (19:00-06:00)').directions[0]!.rows)
    expect(rows[0]!.runs.map(({ from, to }) => [from, to])).toEqual([
      [0, slot(6)],
      [slot(19), DAY_END],
    ])
  })

  test('reads no limit and dates', () => {
    const week = maxspeedWeek('none; 120 (wet); 30 (2024 Aug 02-2026 Mar 31 00:00-24:00)')
    expect(week.directions[0]!.rows[0]!.runs[0]!.value.speed).toBe('none')
    expect(week.conditions.map(({ condition }) => condition)).toEqual([
      'wet',
      '2024 Aug 02-2026 Mar 31 00:00-24:00',
    ])
  })

  test('is empty without details', () => {
    expect(maxspeedWeek(undefined)).toEqual({ directions: [], conditions: [] })
  })
})

describe('maxspeedWeek rules like parse_condition_times', () => {
  const speedsAt = (details: string, hour: number) =>
    plain(maxspeedWeek(details).directions[0]!.rows).map(({ days, runs }) => [
      days,
      runs.find(({ from, to }) => from <= slot(hour) && slot(hour) < to)?.speed,
    ])

  test('a rule after ; starts with all days, times after , keep the days', () => {
    expect(speedsAt('50; 30 (Mo-Fr 06:00-08:00; 13:00-16:00)', 14)).toEqual([
      ['Mo–Fr', 30],
      ['Sa, So', 30],
    ])
    expect(speedsAt('50; 30 (Mo-Fr 06:00-08:00,13:00-16:00)', 14)).toEqual([
      ['Mo–Fr', 30],
      ['Sa, So', 50],
    ])
  })

  test('splits the entries only outside of brackets', () => {
    expect(speedsAt('50; 30 (Mo-Fr 07:00-18:00; Sa 07:00-14:00)', 10)).toEqual([
      ['Mo–Fr', 30],
      ['Sa', 30],
      ['So', 50],
    ])
  })

  test('removes days marked off', () => {
    expect(speedsAt('50; 30 (Mo-Su 07:00-18:00; PH off; SH off)', 10)).toEqual([
      ['Mo–So', 30],
      ['Feiertag', 50],
    ])
    expect(speedsAt('50; 30 (07:00-17:00; Sa,Su off)', 10)).toEqual([
      ['Mo–Fr', 30],
      ['Sa, So', 50],
    ])
  })

  test('a condition with school holidays only is listed apart', () => {
    expect(maxspeedWeek('30; 50 (SH)').conditions).toEqual([
      { direction: undefined, speed: 50, condition: 'SH' },
    ])
  })
})

describe('maxspeedWeek edge cases of the reader', () => {
  const runsOf = (details: string) =>
    plain(maxspeedWeek(details).directions[0]!.rows).map(({ days, runs }) => [
      days,
      runs.map(({ from, to, speed }) => [from, to, speed]),
    ])

  test('a short range covers at least one slot and does not wrap', () => {
    expect(runsOf('50; 30 (Mo-Fr 07:00-07:10)')).toEqual([
      [
        'Mo–Fr',
        [
          [0, slot(7), 50],
          [slot(7), slot(7) + 1, 30],
          [slot(7) + 1, DAY_END, 50],
        ],
      ],
      ['Sa, So', [[0, DAY_END, 50]]],
    ])
  })

  test('day ranges wrap over the weekend', () => {
    expect(runsOf('50; 30 (Fr-Mo 07:00-17:00)').map(([days]) => days)).toEqual([
      'Mo, Fr–So',
      'Di–Do',
    ])
  })

  test('reads PH and SH as days', () => {
    expect(runsOf('50; 30 (07:00-17:00; PH,SH off)').map(([days]) => days)).toEqual([
      'Mo–So',
      'Feiertag',
    ])
    expect(maxspeedWeek('50; 30 (SH 07:00-17:00)').conditions).toHaveLength(1)
  })

  test('skips empty rules, reads 24/7 and hours over 24', () => {
    expect(runsOf('50; 30 (Mo-Fr 07:00-17:00;)')).toHaveLength(2)
    expect(runsOf('50; 30 (24/7)')).toEqual([['Mo–So', [[0, DAY_END, 30]]]])
    expect(runsOf('50; 30 (23:00-33:00)')[0]![1]).toEqual([
      [0, slot(9), 30],
      [slot(9), slot(23), 50],
      [slot(23), DAY_END, 30],
    ])
  })

  test('the lower speed wins where rules overlap', () => {
    const [workdays] = runsOf('50;30 (Mo-Fr 07:00-17:00);40 (06:00-20:00)')
    expect(workdays![1]).toContainEqual([slot(7), slot(17), 30])
  })
})
