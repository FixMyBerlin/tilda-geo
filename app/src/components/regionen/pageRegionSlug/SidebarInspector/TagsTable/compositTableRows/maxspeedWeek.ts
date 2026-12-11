import {
  applyRule,
  emptyWeek,
  readRules,
  toRows,
  type WeekRow,
  type WeekRule,
} from '../weekChart/weekSlots'

// Reads `maxspeed_details` into one week per direction, see `weekSlots` for the time conditions. Like
// `maxspeed_conditional.lua`, a rule replaces the speed without condition and the lower speed wins
// where rules overlap. Entries with other conditions (`wet`, dates, `other_condition`) do not fit the
// week and are returned as `conditions`.

export type Direction = 'forward' | 'backward'
// `none`: no speed limit
export type Speed = number | 'none'

// One entry of `maxspeed_details`; one object per entry, so slots compare with `===`
export type MaxspeedEntry = {
  entry: string
  direction: Direction | undefined
  speed: Speed
  condition?: string
}
type WeekDirection = { direction: Direction | undefined; rows: WeekRow<MaxspeedEntry>[] }
type WeekCondition = { direction: Direction | undefined; speed: Speed; condition: string }
export type MaxspeedWeek = { directions: WeekDirection[]; conditions: WeekCondition[] }

const ENTRY = /^(?:(forward|backward) )?(none|\d+(?:\.\d+)?)(?: \((.*)\))?$/

const speedValue = (speed: Speed) => (speed === 'none' ? Number.POSITIVE_INFINITY : speed)

// A rule replaces the speed without condition; of two rules the lower speed wins
const lowerSpeed = (current: MaxspeedEntry | undefined, entry: MaxspeedEntry) =>
  !current?.condition || speedValue(entry.speed) < speedValue(current.speed) ? entry : current

// Splits `maxspeed_details` at `;` outside of brackets
const splitEntries = (details: string) => details.match(/(?:[^;(]|\([^)]*\))+/g) ?? []

const readEntry = (text: string): MaxspeedEntry[] => {
  const entry = text.trim()
  const match = entry.match(ENTRY)
  if (!match) return []
  const [, direction, speed, condition] = match
  return [
    {
      entry,
      direction: direction as Direction | undefined,
      speed: speed === 'none' ? 'none' : Number(speed),
      condition,
    },
  ]
}

export const maxspeedWeek = (details: string | undefined): MaxspeedWeek => {
  const entries = splitEntries(details ?? '').flatMap(readEntry)
  const rules = new Map<MaxspeedEntry, WeekRule[] | undefined>(
    entries.map((entry) => [entry, entry.condition ? readRules(entry.condition) : []]),
  )
  const directions = entries.some((entry) => entry.direction)
    ? (['forward', 'backward'] as const)
    : [undefined]

  const weeks = directions.map((direction) => {
    const week = emptyWeek<MaxspeedEntry>()
    for (const entry of entries) {
      if (entry.direction && entry.direction !== direction) continue
      if (entry.condition === undefined) {
        for (const slots of week) slots.fill(entry)
      } else {
        for (const rule of rules.get(entry) ?? []) applyRule(week, rule, entry, lowerSpeed)
      }
    }
    return { direction, rows: toRows(week, details ?? '') }
  })

  return {
    // Without any speed on the time axis there is no week to draw
    directions: weeks.filter(({ rows }) => rows.some(({ runs }) => runs.length > 0)),
    conditions: entries.flatMap((entry) =>
      entry.condition !== undefined && !rules.get(entry)
        ? [{ direction: entry.direction, speed: entry.speed, condition: entry.condition }]
        : [],
    ),
  }
}
