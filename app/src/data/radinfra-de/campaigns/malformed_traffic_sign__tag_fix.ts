import type { CampaignType } from '../schema/campaignsSchema'

// For now only the ways with a safe suggestion. Once MapRoulette can mix tasks with and without
// a tag fix (https://github.com/maproulette/maproulette-backend/issues/1317), this campaign takes
// all ways of `malformed_traffic_sign`.
export const malformed_traffic_sign__tag_fix: CampaignType = {
  id: 'malformed_traffic_sign__tag_fix',
  title: 'Fehler im Verkehrszeichen-Tag (mit Korrekturvorschlag)',
  pubDate: new Date('2026-12-11T10:00'),
  category: 'traffic_signs',
  recommendedAction: 'map',
  visibility: 'hidden',
  description:
    'Diese Kampagne enthält Wege mit einem Fehler im Wert des `traffic_sign*`-Tags, für den es einen Korrekturvorschlag gibt',
  task: '**Bitte prüfe den Korrekturvorschlag für die Tags `traffic_sign`, `traffic_sign:forward`, `traffic_sign:backward` und übernimm ihn, wenn er stimmt.** Weitere Hinweise findet Du in der Aufgabenbeschreibung.',
  mapUrl: 'https://tilda-geo.de/regionen/radinfra?config=v92cax.27xwlg.3dc&v=2',
  maprouletteChallenge: {
    enabled: true,
    id: null,
    checkinComment: '`traffic_sign:*` korrigiert.',
    checkinSource: 'radinfra_de',
    resultsLimited: false,
    tagFix: 'traffic_sign',
  },
  taskTemplate: `
Das Verkehrszeichen-Tag an diesem Weg enthält einen Fehler, zum Beispiel ein doppeltes \`DE:\`, Leerzeichen oder ein falsches Trennzeichen.

## Aufgabe

**Bitte prüfe den Korrekturvorschlag und übernimm ihn, wenn er stimmt.**

* Der Vorschlag ändert nur die Schreibweise, nicht die Verkehrszeichen selbst. Er stammt aus den Daten der letzten Aktualisierung: Vergleiche ihn mit dem aktuellen Wert am Weg.
* Wenn der Vorschlag nicht passt, lehne ihn ab und korrigiere den Wert von Hand.
* [Das Verkehrszeichen-Tool](https://trafficsigns.osm-verkehrswende.org/DE) hilft, den richtigen Wert zu finden.

## Hilfsmittel

* [OpenStreetMap](%%OSM_URL%%)
* [Mapillary-Link vom Anfang der Straße](%%MAPILLARY_URL_START%%)
* [Mapillary-Link vom Ende der Straße](%%MAPILLARY_URL_END%%)
* [TILDA Radverkehr an dieser Stelle](%%ATLAS_URL%%)
`,
}
