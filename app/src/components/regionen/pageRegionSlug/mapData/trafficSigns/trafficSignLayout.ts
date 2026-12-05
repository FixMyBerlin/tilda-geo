import { hasBundledSvg, type SignStateType } from '@osm-traffic-signs/converter'
import {
  parseTrafficSignTagSigns,
  trafficSignCountryPrefix,
} from '@/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/utils/trafficSignFromTag'
import type { TrafficSignCardColumnInput } from './trafficSignCardImageId'

const trafficSignMaxItemsPerColumn = 4

type TrafficSignLayoutItem =
  | { type: 'recognized'; svgKey: string }
  | { type: 'unknownMain' }
  | { type: 'unknownSupplementary' }
  | { type: 'freeText' }

export type TrafficSignLayoutColumn = {
  direction: number | null
  items: TrafficSignLayoutItem[]
  /** Items beyond `trafficSignMaxItemsPerColumn`, shown in the "+n" row. */
  hiddenCount: number
}

// Sentinels for "no sign expected"; the Inspector hides them the same way.
const ignoredSignValues = new Set(['none', 'never'])

/**
 * The key for `loadTrafficSignSvg`: the parsed sign's `osmValuePart`, which resolves to the sign's
 * own SVG (`274.1[20]` parses to `274.1-20`, `325.1[30]` has its own SVG).
 */
const svgKeyOf = (sign: SignStateType) =>
  sign.recodgnizedSign && hasBundledSvg(trafficSignCountryPrefix, sign.osmValuePart)
    ? sign.osmValuePart
    : undefined

const classifySign = (sign: SignStateType): TrafficSignLayoutItem => {
  const svgKey = svgKeyOf(sign)
  if (svgKey) return { type: 'recognized', svgKey }

  const value = sign.osmValuePart
  const isCode = /\d/.test(value) && /^[\w.[\]-]+$/.test(value)
  if (value.startsWith('"') || !isCode) return { type: 'freeText' }

  // The converter's `kind` of an unknown code depends on the other codes of the tag, so the number
  // decides: German Zusatzzeichen are 1000-… to 1053-…, main signs are not.
  const isSupplementary = /^1\d{3}-/.test(value)
  return isSupplementary ? { type: 'unknownSupplementary' } : { type: 'unknownMain' }
}

export const buildTrafficSignLayout = (columns: TrafficSignCardColumnInput[]) =>
  columns.map(({ d, s }) => {
    const items = parseTrafficSignTagSigns(s)
      .filter((sign) => sign.osmValuePart !== '' && !ignoredSignValues.has(sign.osmValuePart))
      .map(classifySign)
    return {
      direction: d,
      items: items.slice(0, trafficSignMaxItemsPerColumn),
      hiddenCount: Math.max(0, items.length - trafficSignMaxItemsPerColumn),
    } satisfies TrafficSignLayoutColumn
  })

export const layoutSvgKeys = (layout: TrafficSignLayoutColumn[]) => {
  const keys = new Set<string>()
  for (const column of layout) {
    for (const item of column.items) {
      if (item.type === 'recognized') keys.add(item.svgKey)
    }
  }
  return [...keys]
}
