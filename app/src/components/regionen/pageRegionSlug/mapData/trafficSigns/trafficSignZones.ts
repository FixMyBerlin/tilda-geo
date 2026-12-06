export const trafficSignZonesSourceLayer = 'trafficSignZones'

export type TrafficSignZoneClass = 'speed' | 'bicycle' | 'living' | 'pedestrian' | 'parking'

/** `zone_source` of a zone that is assumed from a speed limit without a zone tag. Other zones are `tag` or have no `zone_source`. */
export const trafficSignZoneAssumedSource = 'maxspeed'

export const isTrafficSignZoneLayer = (sourceLayer: string | undefined) =>
  sourceLayer === trafficSignZonesSourceLayer

export const trafficSignZoneDocumentedKeys = [
  'traffic_sign__if_present',
  'zone_class',
  'zone_value__if_present',
  'zone_source__if_present',
  'streets__if_present',
] satisfies string[]

const zoneClassTitle = (zoneClass: unknown, zoneValue: unknown) => {
  // `yes` marks a zone that is known from its sign only, without a zone name.
  const value =
    zoneValue === undefined || zoneValue === '' || zoneValue === 'yes'
      ? undefined
      : String(zoneValue)
  switch (zoneClass) {
    case 'speed':
      return value ? `Tempo-${value}-Zone` : 'Tempo-Zone'
    case 'bicycle':
      return 'Fahrradzone'
    case 'living':
      return 'Verkehrsberuhigter Bereich'
    case 'pedestrian':
      return 'Fußgängerzone'
    case 'parking':
      return value ? `Parkzone: ${value}` : 'Parkzone'
    default:
      return 'Zone'
  }
}

export const trafficSignZoneTitle = ({
  kind,
  zone_class,
  zone_value,
  zone_source,
}: {
  kind?: unknown
  zone_class?: unknown
  zone_value?: unknown
  zone_source?: unknown
}) => {
  if (kind === 'gap') return 'Lücke in der Zone'
  const title = zoneClassTitle(zone_class, zone_value)
  if (kind === 'candidate') return `Kandidat für eine ${title}`
  return zone_source === trafficSignZoneAssumedSource ? `${title} (vermutet)` : title
}
