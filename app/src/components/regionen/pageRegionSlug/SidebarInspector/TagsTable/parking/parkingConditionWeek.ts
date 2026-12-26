import { applyRule, emptyWeek, readRules, toRows, type WeekRow } from '../weekChart/weekSlots'
import { splitParkingConditionCategoryValue } from './parkingConditionCategorySegment'

// The classes of `condition_category` that apply in a slot, without their time group, e.g.
// `['time_limited (3 hours)']`. One object per set of classes, so slots compare with `===`.
export type ParkingConditionSlot = { classes: string[] }

const GROUP = /\(([^()]*)\)/g

/** `time_limited` of `time_limited (3 hours)` */
export const parkingConditionBase = (segment: string) => segment.match(/^[a-z_]+/)?.[0]

/**
 * The classes of `condition_category` with times as one week, in the order of `condition_category`.
 * A class holds its time in one of its bracket groups, next to details like `(3 hours)` or
 * `(only delivery)`; the first group that reads as times is used. Processing already cuts the times
 * of prohibitions out of the other classes, so most slots hold one class. Classes without times
 * (`charging`) or with times that do not fit a week (`except Mo-Sa 00:00-09:00`, months) are left out;
 * without any class with times there are no rows.
 * `outside` names the class of the slots between the times, e.g. `free`; it applies only when every
 * class has times, since a class without times (`charging`) holds the whole week.
 */
export const parkingConditionWeek = (
  conditionCategory: string | undefined,
  { outside }: { outside?: string } = {},
): WeekRow<ParkingConditionSlot>[] => {
  const slots = new Map<string, ParkingConditionSlot>()
  const slotOf = (classes: string[]) => {
    const key = classes.join(';')
    if (!slots.has(key)) slots.set(key, { classes })
    return slots.get(key)!
  }
  const addClass = (current: ParkingConditionSlot | undefined, slot: ParkingConditionSlot) => {
    if (!current) return slot
    const added = slot.classes.filter((name) => !current.classes.includes(name))
    return added.length ? slotOf([...current.classes, ...added]) : current
  }

  const week = emptyWeek<ParkingConditionSlot>()
  let hasTimes = false
  let everyClassHasTimes = true
  for (const segment of splitParkingConditionCategoryValue(conditionCategory ?? '')) {
    const times = [...segment.matchAll(GROUP)]
      .map(([group, text]) => ({ group, rules: readRules(text!) }))
      .find(({ rules }) => rules)
    if (!parkingConditionBase(segment)) continue
    if (!times?.rules) {
      everyClassHasTimes = false
      continue
    }

    const withoutTimes = segment.replace(times.group, '').replace(/\s+/g, ' ').trim()
    for (const rule of times.rules) applyRule(week, rule, slotOf([withoutTimes]), addClass)
    hasTimes = true
  }
  if (!hasTimes) return []
  if (outside && everyClassHasTimes) {
    const outsideSlot = slotOf([outside])
    for (const slots of week) slots.forEach((value, index) => (slots[index] = value ?? outsideSlot))
  }
  return toRows(week, conditionCategory ?? '')
}
