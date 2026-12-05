import { trafficSignTagToSigns } from '@osm-traffic-signs/converter'
import type { SignStateType } from '@osm-traffic-signs/converter'

export const trafficSignCountryPrefix = 'DE' satisfies 'DE'

export type TrafficSignDisplayItem = {
  key: string
  recognized: boolean
  label: string
  svgName: string | null
}

function signToDisplayItem(sign: SignStateType) {
  return {
    key: sign.osmValuePart,
    recognized: sign.recognized,
    label: sign.descriptiveName ?? sign.osmValuePart,
    svgName: sign.recognized ? sign.svgName : null,
  } satisfies TrafficSignDisplayItem
}

export function parseTrafficSignTagSigns(raw: string) {
  return trafficSignTagToSigns(raw, trafficSignCountryPrefix)
}

export function parseTrafficSignTag(raw: string | undefined) {
  if (raw === undefined) return undefined
  return parseTrafficSignTagSigns(raw).map(signToDisplayItem)
}
