import type { FileMapDataSubcategoryStyleLegend } from '../types'
import {
  parkingConditions,
  parkingKinds,
  parkingOffStreetCategories,
  parkingSurfaces,
} from './layers/parkingValues'

/** Legend colors align with the layers `parkingTilda_street_*` and `parkingTilda_off_*`. */

const parkingTildaLegendSeparateAreasShadow = {
  id: 'shadow',
  name: 'Separat erfasste Parkflächen',
  style: {
    type: 'fill' as const,
    color: 'rgba(97, 143, 168, 0.15)',
  },
} satisfies FileMapDataSubcategoryStyleLegend

/** Straßenraum — Parkbeschränkungen (`condition_category`), Linien + Schatten-Flächen. */
export const parkingTildaStreetDefaultLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'no_stopping',
    name: 'Absolutes Haltverbot',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.noStopping,
    },
    style: { type: 'line', color: '#EB0000' },
  },
  {
    id: 'bus_lane',
    name: 'Bussonderfahrstreifen',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.busLane,
    },
    style: { type: 'line', color: '#EB0000' },
  },
  {
    id: 'no_parking',
    name: 'Eingeschränktes Haltverbot',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.noParking,
    },
    style: { type: 'line', color: '#F97316' },
  },
  {
    id: 'disabled_private',
    name: 'Personenbezogener Behindertenparkplatz',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.disabledPrivate,
    },
    style: { type: 'line', color: '#5B21B6' },
  },
  {
    id: 'disabled',
    name: 'Behindertenparkplatz',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.disabled,
    },
    style: { type: 'line', color: '#8B5CF6' },
  },
  {
    id: 'loading',
    name: 'Ladezone',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.loading,
    },
    style: { type: 'line', color: '#93D6FF' },
  },
  {
    id: 'charging',
    name: 'Laden von Elektrofahrzeugen',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.charging,
    },
    style: { type: 'line', color: '#5EF20C' },
  },
  {
    id: 'taxi',
    name: 'Taxenstand',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.taxi,
    },
    style: { type: 'line', color: '#FEE13A' },
  },
  {
    id: 'car_sharing',
    name: 'Nur für Carsharing-Fahrzeuge',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.carSharing,
    },
    style: { type: 'line', color: '#6B7280' },
  },
  {
    id: 'private',
    name: 'Privat',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.private,
    },
    desc: [
      '`private` — in OSM als privat erfasst.',
      '`assumed_private` — ohne explizite Angabe als privat geschätzt.',
    ],
    style: { type: 'line', color: '#FF7162' },
  },
  {
    id: 'vehicle_restriction',
    name: 'Fahrzeugbeschränkung',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.vehicleRestriction,
    },
    desc: [
      '`vehicle_restriction` — Beschränkung auf Fahrzeugklassen.',
      '`maxweight` — Gewichtsbegrenzung.',
    ],
    style: { type: 'line', color: '#6B7280' },
  },
  {
    id: 'access_restriction',
    name: 'Zugangsbeschränkung',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.accessRestriction,
    },
    style: { type: 'line', color: '#4B5563' },
  },
  {
    id: 'mixed',
    name: 'Nur mit Parkschein oder Bewohnerparkausweis',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.mixed,
    },
    style: { type: 'line', color: '#2EB499' },
  },
  {
    id: 'residents',
    name: 'Nur mit Bewohnerparkausweis',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.residents,
    },
    style: { type: 'line', color: '#BE3C3C' },
  },
  {
    id: 'paid',
    name: 'Nur mit Parkschein',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.paid,
    },
    style: { type: 'line', color: '#0E7490' },
  },
  {
    id: 'time_limited',
    name: 'Höchstparkdauer',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.timeLimited,
    },
    style: { type: 'line', color: '#60A5FA' },
  },
  {
    id: 'free',
    name: 'Keine Parkbeschränkungen',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.free,
    },
    desc: [
      '`free` — in OSM explizit keine Gebühren und keine Beschränkungen erfasst.',
      '`assumed_free` — keine Angaben in OSM, daher als frei von Beschränkungen angenommen.',
    ],
    style: { type: 'line', color: '#16A34A' },
  },
  {
    id: 'unspecified',
    name: 'Unbestimmt / Sonstiges',
    filter: {
      table: 'parkings',
      key: 'condition_category_primary',
      condition: parkingConditions.unspecified,
    },
    desc: [
      '`unspecified` — Bedingung nicht eindeutig klassifizierbar.',
      '`default` — Fallback, wenn keine andere Kategorie passt.',
    ],
    style: { type: 'line', color: '#4B5563' },
  },
  parkingTildaLegendSeparateAreasShadow,
]

/** Abseits — Parkbeschränkungen (`condition_category`), Füllflächen. */
export const parkingTildaOffStreetDefaultLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'no_stopping',
    name: 'Absolutes Haltverbot',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.noStopping,
    },
    style: { type: 'fill', color: '#EB0000' },
  },
  {
    id: 'bus_lane',
    name: 'Bussonderfahrstreifen',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.busLane,
    },
    style: { type: 'fill', color: '#EB0000' },
  },
  {
    id: 'no_parking',
    name: 'Eingeschränktes Haltverbot',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.noParking,
    },
    style: { type: 'fill', color: '#F97316' },
  },
  {
    id: 'disabled_private',
    name: 'Personenbezogener Behindertenparkplatz',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.disabledPrivate,
    },
    style: { type: 'fill', color: '#5B21B6' },
  },
  {
    id: 'disabled',
    name: 'Behindertenparkplatz',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.disabled,
    },
    style: { type: 'fill', color: '#8B5CF6' },
  },
  {
    id: 'loading',
    name: 'Ladezone',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.loading,
    },
    style: { type: 'fill', color: '#93D6FF' },
  },
  {
    id: 'charging',
    name: 'Laden von Elektrofahrzeugen',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.charging,
    },
    style: { type: 'fill', color: '#5EF20C' },
  },
  {
    id: 'taxi',
    name: 'Taxenstand',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.taxi,
    },
    style: { type: 'fill', color: '#FEE13A' },
  },
  {
    id: 'car_sharing',
    name: 'Nur für Carsharing-Fahrzeuge',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.carSharing,
    },
    style: { type: 'fill', color: '#6B7280' },
  },
  {
    id: 'private',
    name: 'Privat',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.private,
    },
    desc: [
      '`private` — in OSM als privat erfasst.',
      '`assumed_private` — ohne explizite Angabe als privat geschätzt.',
    ],
    style: { type: 'fill', color: '#FF7162' },
  },
  {
    id: 'vehicle_restriction',
    name: 'Fahrzeugbeschränkung',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.vehicleRestriction,
    },
    desc: [
      '`vehicle_restriction` — Beschränkung auf Fahrzeugklassen.',
      '`maxweight` — Gewichtsbegrenzung.',
    ],
    style: { type: 'fill', color: '#6B7280' },
  },
  {
    id: 'access_restriction',
    name: 'Zugangsbeschränkung',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.accessRestriction,
    },
    style: { type: 'fill', color: '#4B5563' },
  },
  {
    id: 'mixed',
    name: 'Nur mit Parkschein oder Bewohnerparkausweis',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.mixed,
    },
    style: { type: 'fill', color: '#2EB499' },
  },
  {
    id: 'residents',
    name: 'Nur mit Bewohnerparkausweis',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.residents,
    },
    style: { type: 'fill', color: '#BE3C3C' },
  },
  {
    id: 'paid',
    name: 'Nur mit Parkschein',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.paid,
    },
    style: { type: 'fill', color: '#0E7490' },
  },
  {
    id: 'time_limited',
    name: 'Höchstparkdauer',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.timeLimited,
    },
    style: { type: 'fill', color: '#60A5FA' },
  },
  {
    id: 'free',
    name: 'Keine Parkbeschränkungen',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.free,
    },
    desc: [
      '`free` — in OSM explizit keine Gebühren und keine Beschränkungen erfasst.',
      '`assumed_free` — keine Angaben in OSM, daher als frei von Beschränkungen angenommen.',
    ],
    style: { type: 'fill', color: '#16A34A' },
  },
  {
    id: 'unspecified',
    name: 'Unbestimmt / Sonstiges',
    filter: {
      table: 'off_street_parking_areas',
      key: 'condition_category_primary',
      condition: parkingConditions.unspecified,
    },
    desc: [
      '`unspecified` — Bedingung nicht eindeutig klassifizierbar.',
      '`default` — Fallback, wenn keine andere Kategorie passt.',
    ],
    style: { type: 'fill', color: '#4B5563' },
  },
]

/** Straßenraum — Oberfläche (`park_street_surface`). */
export const parkingTildaStreetSurfaceLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'surface-soft',
    name: 'Durchlässig',
    filter: { table: 'parkings', key: 'surface', condition: parkingSurfaces.soft },
    style: { type: 'line', color: 'hsl(142, 94%, 40%)' },
  },
  {
    id: 'surface-semi',
    name: 'Etwas durchlässig',
    filter: { table: 'parkings', key: 'surface', condition: parkingSurfaces.semi },
    style: { type: 'line', color: 'hsl(164, 92%, 42%)' },
  },
  {
    id: 'surface-hard',
    name: 'Undurchlässig',
    filter: { table: 'parkings', key: 'surface', condition: parkingSurfaces.hard },
    style: { type: 'line', color: 'hsl(344, 93%, 35%)' },
  },
  {
    id: 'surface-unknown',
    name: 'Unkategorisiert',
    filter: {
      table: 'parkings',
      key: 'surface',
      condition: parkingSurfaces.uncategorized,
    },
    style: { type: 'line', color: 'hsl(280, 94%, 63%)' },
  },
  {
    id: 'surface-missing',
    name: 'Keine Angabe',
    filter: { table: 'parkings', key: 'surface', condition: [''] },
    style: { type: 'line', color: 'rgb(199, 199, 199)' },
  },
  parkingTildaLegendSeparateAreasShadow,
]

/** Abseits — Oberfläche (`park_off_surface_area`). */
export const parkingTildaOffStreetSurfaceLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'surface-soft',
    name: 'Durchlässig',
    filter: { table: 'off_street_parking_areas', key: 'surface', condition: parkingSurfaces.soft },
    style: { type: 'fill', color: 'hsl(142, 94%, 40%)' },
  },
  {
    id: 'surface-semi',
    name: 'Etwas durchlässig',
    filter: { table: 'off_street_parking_areas', key: 'surface', condition: parkingSurfaces.semi },
    style: { type: 'fill', color: 'hsl(164, 92%, 42%)' },
  },
  {
    id: 'surface-hard',
    name: 'Undurchlässig',
    filter: { table: 'off_street_parking_areas', key: 'surface', condition: parkingSurfaces.hard },
    style: { type: 'fill', color: 'hsl(344, 93%, 35%)' },
  },
  {
    id: 'surface-unknown',
    name: 'Unkategorisiert',
    filter: {
      table: 'off_street_parking_areas',
      key: 'surface',
      condition: parkingSurfaces.uncategorized,
    },
    style: { type: 'fill', color: 'hsl(280, 94%, 63%)' },
  },
  {
    id: 'surface-missing',
    name: 'Keine Angabe',
    filter: { table: 'off_street_parking_areas', key: 'surface', condition: [''] },
    style: { type: 'fill', color: 'rgb(199, 199, 199)' },
  },
]

/** Abseits — Typ (`park_off_kind_area` / `category`). */
export const parkingTildaOffStreetKindLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'multi-storey-rooftop',
    name: 'Parkhaus, Dachparkplatz',
    filter: {
      table: 'off_street_parking_areas',
      key: 'category',
      condition: parkingOffStreetCategories.multiStorey,
    },
    style: { type: 'fill', color: 'rgb(233, 91, 84)' },
  },
  {
    id: 'underground',
    name: 'Tiefgarage',
    filter: {
      table: 'off_street_parking_areas',
      key: 'category',
      condition: parkingOffStreetCategories.underground,
    },
    style: { type: 'fill', color: 'rgb(142, 192, 169)' },
  },
  {
    id: 'garage-carport',
    name: 'Garage, Carport, Schuppen',
    filter: {
      table: 'off_street_parking_areas',
      key: 'category',
      condition: parkingOffStreetCategories.garage,
    },
    style: { type: 'fill', color: 'rgb(251, 206, 74)' },
  },
  {
    id: 'surface',
    name: 'Flächenparkplätze',
    filter: {
      table: 'off_street_parking_areas',
      key: 'category',
      condition: parkingOffStreetCategories.outside,
    },
    style: { type: 'fill', color: 'rgb(48, 159, 219)' },
  },
]

/** Straßenraum — Lage (`park_street_kind` / `parking`). */
export const parkingTildaStreetKindLegends: FileMapDataSubcategoryStyleLegend[] = [
  {
    id: 'street_side',
    name: 'Straßenrand (Parkbucht)',
    filter: { table: 'parkings', key: 'parking', condition: parkingKinds.streetSide },
    style: { type: 'line', color: 'rgb(105, 77, 81)' },
  },
  {
    id: 'shoulder',
    name: 'Seitenstreifen',
    filter: { table: 'parkings', key: 'parking', condition: parkingKinds.shoulder },
    style: { type: 'line', color: 'rgb(161, 142, 119)' },
  },
  {
    id: 'half_on_kerb',
    name: 'Halb auf Bordstein',
    filter: { table: 'parkings', key: 'parking', condition: parkingKinds.halfOnKerb },
    style: { type: 'line', color: 'rgb(177, 171, 174)' },
  },
  {
    id: 'on_kerb',
    name: 'Auf Bordstein',
    filter: { table: 'parkings', key: 'parking', condition: parkingKinds.onKerb },
    style: { type: 'line', color: 'rgb(107, 117, 165)' },
  },
  {
    id: 'default',
    name: 'Sonstiges',
    filter: {
      table: 'parkings',
      key: 'parking',
      condition: parkingKinds.other,
    },
    style: { type: 'line', color: 'rgb(206, 189, 134)' },
  },
]
