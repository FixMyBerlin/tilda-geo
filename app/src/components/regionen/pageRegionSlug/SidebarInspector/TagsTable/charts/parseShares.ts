export type Share = {
  label: string
  /** @desc As written in the text, e.g. `47 %` */
  percentText: string
  /** @desc Share of the bar in percent */
  width: number
  /** @desc The part the text leaves out (values under 1 % are not listed) */
  isRest?: boolean
}

const SHARE_ENTRY = /^(\d+(?:[.,]\d+)?) ?% (.+)$/
// Entries are joined by `; `, but values may hold `;` themselves (OSM `traffic_sign=DE:274[30];DE:276`).
// So the text is only split where the next entry starts with a percent.
const ENTRY_SEPARATOR = /;\s*(?=\d+(?:[.,]\d+)? ?% )/

/**
 * `null` when one entry does not match, so the row shows the text instead.
 * The text lists only values from 1 %; when its percents add up to less than 100, the difference is
 * appended as a rest. Above 100 (rounding) the widths are scaled down to 100.
 */
export const parseShares = (input: unknown): Share[] | null => {
  if (typeof input !== 'string') return null

  const entries = input
    .split(ENTRY_SEPARATOR)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => entry.match(SHARE_ENTRY))
  if (!entries.length || entries.some((match) => !match)) return null

  const shares = entries.map((match) => {
    const [, rawPercent, label] = match!
    return { label: label!.trim(), percent: Number(rawPercent!.replace(',', '.')) }
  })
  const total = shares.reduce((sum, share) => sum + share.percent, 0)
  if (total <= 0) return null

  const scale = total > 100 ? 100 / total : 1
  const result: Share[] = shares.map(({ label, percent }) => ({
    label,
    percentText: `${percent} %`,
    width: percent * scale,
  }))
  const rest = 100 - total
  if (rest >= 0.5) {
    result.push({ label: 'Rest', percentText: `${Math.round(rest)} %`, width: rest, isRest: true })
  }
  return result
}
