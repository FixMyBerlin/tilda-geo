import type { MapDataExportConfig } from './exports.const'

export const exportConfigssTildaParking: MapDataExportConfig[] = [
  {
    id: 'parkings',
    desc: 'Prozessierte Parkraumdaten aus OpenStreetMap.',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
  {
    id: 'parkings_edges',
    desc: 'Zusammengefasste Straßenkanten mit Stellplatzsumme je Straßenseite (`capacity_*` öffentlich, `capacity_private_*` privat).',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
  {
    id: 'parkings_no',
    desc: 'Bereiche mit Park- und Halteverboten sowie Angaben zur Vollständigkeit und Qualitätssicherung.',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
  {
    id: 'parkings_separate',
    title: 'Straßenparken (separat erfasste Flächen)',
    desc: 'Separat erfasste Parkraumflächen im Straßenraum aus OpenStreetMap (u.a. Parkbuchten und markierte Einzelstellplätze).',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
  {
    id: 'off_street_parking_areas',
    desc: 'Parkraumflächen abseits der Straße.',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
  {
    id: 'off_street_parking_points',
    title: 'Zugangspunkte zu (Tief-)Garagen und Parkhäusern',
    desc: 'Zugangspunkte zu Parkmöglichkeiten abseits des Straßenraums, wie (Tief-)Garagen und Parkhäusern.',
    attributionHtml:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>; <a href="https://tilda-geo.de">tilda-geo.de</a>',
    licence: 'ODbL',
  },
]
