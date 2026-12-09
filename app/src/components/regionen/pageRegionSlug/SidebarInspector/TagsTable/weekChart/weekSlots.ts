// A week of quarter hours per day, filled from the normalized time conditions of processing, e.g.
// `Mo-Fr 07:00-17:00`, `Sa,Su,PH 06:00-22:00` or `Mo-Fr 07:00-18:00; Sa 07:00-14:00`. They are read
// like `parse_condition_times.lua`: a rule after `;` starts with all days, times after `,` keep the
// days before them, `off` removes days.

export const MINUTES_PER_SLOT = 15
export const SLOTS_PER_DAY = (24 * 60) / MINUTES_PER_SLOT

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const DAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So', 'Feiertag']
const HOLIDAY = 7
// School holidays are a day for the reader but have no row
const SCHOOL_HOLIDAY = 8
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6, HOLIDAY]

const DAY_PIECE = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/
const TIME = /^(\d\d?):(\d\d)-(\d\d?):(\d\d)$/

export type WeekRule = { days: number[]; from: number; to: number }
// One stretch of a day; `T` holds what applies there
type WeekRun<T> = { from: number; to: number; value: T }
// Days with the same runs, e.g. `Mo–Fr`
export type WeekRow<T> = { days: string; runs: WeekRun<T>[] }
// Per day a value for every quarter hour, `undefined` where nothing applies
export type Week<T> = (T | undefined)[][]

/** `Fr-Mo` wraps over the weekend like `expand_day_piece`. */
const readDayPiece = (piece: string) => {
  if (piece === 'PH') return [HOLIDAY]
  if (piece === 'SH') return [SCHOOL_HOLIDAY]
  const match = piece.match(DAY_PIECE)
  if (!match) return undefined
  const from = WEEKDAYS.indexOf(match[1]!)
  const to = match[2] ? WEEKDAYS.indexOf(match[2]) : from
  return Array.from({ length: ((to - from + 7) % 7) + 1 }, (_, index) => (from + index) % 7)
}

/** Minutes after midnight; `33:00` is 09:00 of the next day like in the Lua reader. */
const readMinutes = (hours: string, minutes: string) => {
  const value = Number(hours) * 60 + Number(minutes)
  return value > 24 * 60 ? value - 24 * 60 : value
}

/** The time rules of a condition, or undefined when it holds anything else (`wet`, dates). */
export const readRules = (condition: string): WeekRule[] | undefined => {
  const rules: WeekRule[] = []
  const offDays = new Set<number>()
  for (const ruleText of condition.split(';')) {
    let days: number[] | undefined
    let daysHandled = true
    let firstRuleOfDays = rules.length
    const addRule = (from: number, to: number) => {
      rules.push({ days: days ?? ALL_DAYS, from, to })
      daysHandled = true
    }
    for (const piece of ruleText.split(/[,\s]+/).filter(Boolean)) {
      const pieceDays = readDayPiece(piece)
      const time = piece.match(TIME)
      if (pieceDays) {
        // Days after a time or after `off` start a new set: `Mo-Fr 07:00-18:00 Sa 07:00-14:00`
        if (daysHandled) {
          days = []
          daysHandled = false
          firstRuleOfDays = rules.length
        }
        days!.push(...pieceDays)
      } else if (time) {
        addRule(readMinutes(time[1]!, time[2]!), readMinutes(time[3]!, time[4]!))
      } else if (piece === '24/7') {
        addRule(0, 24 * 60)
      } else if (piece === 'off' && days) {
        // `Sa,Su off`: these days get none of the rules
        rules.splice(firstRuleOfDays)
        for (const day of days) offDays.add(day)
        daysHandled = true
      } else {
        return undefined
      }
    }
    if (days && !daysHandled) addRule(0, 24 * 60)
  }
  if (rules.length === 0) return undefined
  // A rule only for school holidays (`SH 07:00-17:00`) has no row to show it
  if (rules.some(({ days }) => days.every((day) => day === SCHOOL_HOLIDAY))) return undefined
  return rules.map((rule) => ({
    ...rule,
    days: rule.days.filter((day) => day !== SCHOOL_HOLIDAY && !offDays.has(day)),
  }))
}

export const emptyWeek = <T>(): Week<T> =>
  ALL_DAYS.map(() => Array<T | undefined>(SLOTS_PER_DAY).fill(undefined))

const nextDay = (day: number) => (day === HOLIDAY ? HOLIDAY : (day + 1) % 7)

/** `merge` decides between the value of a slot and the new one; by default the new one wins. */
export const applyRule = <T>(
  week: Week<T>,
  rule: WeekRule,
  value: T,
  merge: (current: T | undefined, value: T) => T = (_current, next) => next,
) => {
  const setSlots = (slots: (T | undefined)[], from: number, to: number) => {
    for (let index = from; index < to; index++) slots[index] = merge(slots[index], value)
  }
  // At least one slot, also for `07:00-07:10`
  const from = Math.floor(rule.from / MINUTES_PER_SLOT)
  const to = Math.ceil(rule.to / MINUTES_PER_SLOT)
  for (const day of rule.days) {
    if (rule.to > rule.from) {
      setSlots(week[day]!, from, Math.max(to, from + 1))
    } else {
      // Over midnight, e.g. `22:00-06:00`: the morning belongs to the next day
      setSlots(week[day]!, from, SLOTS_PER_DAY)
      setSlots(week[nextDay(day)]!, 0, to)
    }
  }
}

const toRuns = <T>(slots: (T | undefined)[]) => {
  const runs: WeekRun<T>[] = []
  slots.forEach((value, index) => {
    if (value === undefined) return
    const last = runs.at(-1)
    if (last && last.to === index && last.value === value) last.to = index + 1
    else runs.push({ from: index, to: index + 1, value })
  })
  return runs
}

const dayLabel = (days: number[]) => {
  const groups: number[][] = []
  for (const day of days) {
    const group = groups.at(-1)
    if (group && day === group.at(-1)! + 1 && day !== HOLIDAY) group.push(day)
    else groups.push([day])
  }
  return groups
    .map((group) => {
      const first = DAY_LABELS[group[0]!]
      if (group.length === 1) return first
      return `${first}${group.length > 2 ? '–' : ', '}${DAY_LABELS[group.at(-1)!]}`
    })
    .join(', ')
}

/**
 * Joins the days with the same slots into one row: `Mo–Fr`, `Sa, So`. Holidays get their own row only
 * when `conditions` name them (`PH`). Slots compare with `===`.
 */
export const toRows = <T>(week: Week<T>, conditions: string): WeekRow<T>[] => {
  const days = /\bPH\b/.test(conditions) ? ALL_DAYS : ALL_DAYS.filter((day) => day !== HOLIDAY)
  const rows: { days: number[]; slots: (T | undefined)[] }[] = []
  for (const day of days) {
    const slots = week[day]!
    const same = rows.find((row) => row.slots.every((slot, index) => slot === slots[index]))
    if (same) same.days.push(day)
    else rows.push({ days: [day], slots })
  }
  return rows.map((row) => ({ days: dayLabel(row.days), runs: toRuns(row.slots) }))
}
