/** German labels for the persisted per-hexagon scores (`space_finder.scenario_hexagons`). */
export const SPACE_FINDER_SCORE_LABELS: Record<string, string> = {
  score_bedarf: 'Bedarf',
  score_bebauung: 'Bebauung',
  score_radweg: 'Radweg',
  score_hangneigung: 'Geländeneigung',
  score_oepnv: 'ÖPNV + Bikesharing',
  score_zielorte: 'Zielorte',
  score_vegetation: 'Vegetation',
  score_kreuzung: 'Kreuzungen',
  score_parken: 'Parken',
  score_tempo30: 'Tempo 30',
  score_platz: 'Plätze',
  score_versiegelung: 'Versiegelung',
  score_fussgaengerzone: 'Fußgängerzonen',
  score_bestand: 'Bestandsanlagen',
  score_eigendaten: 'Eigene Daten',
  score_bewohnerbedarf: 'Bewohnerbedarf (Zensus)',
}

/**
 * The score breakdown of a hexagon in display order: per group (Bedarf, Bebauung) the 0–100
 * criteria (weighted average into the group score), then the signed point bonuses/maluses on top.
 * Shared by the hexagon inspector and the Prüfliste take-over so both show the same hierarchy.
 */
export const SPACE_FINDER_SCORE_GROUPS: {
  /** Same keys as `WEIGHT_GROUPS` — ties the breakdown to the variant weights and group colors. */
  key: 'bedarf' | 'bebauung'
  label: string
  /** Persisted sub-score of the whole group. */
  scoreKey: string
  criteria: string[]
  modifiers: string[]
  /** Announced but not yet integrated criteria (no data on the hexagon). */
  comingSoon?: string[]
}[] = [
  {
    key: 'bedarf',
    label: 'Bedarf',
    scoreKey: 'score_bedarf',
    criteria: ['score_radweg', 'score_oepnv'],
    modifiers: ['score_fussgaengerzone', 'score_bewohnerbedarf', 'score_zielorte', 'score_bestand'],
  },
  {
    key: 'bebauung',
    label: 'Bebauung',
    scoreKey: 'score_bebauung',
    // No criteria: Bebauung is the signed sum of its bonuses/penalties (0 = neutral).
    criteria: [],
    modifiers: [
      'score_hangneigung',
      'score_vegetation',
      'score_versiegelung',
      'score_platz',
      'score_kreuzung',
      'score_parken',
      'score_tempo30',
    ],
  },
]

/** German labels for `SpaceFinderArea.useCase`. */
export const SPACE_FINDER_USE_CASE_LABELS: Record<string, string> = {
  fahrradbox: 'Fahrradboxen',
  fahrradabstellanlage: 'Fahrradabstellanlage',
  mobilitaetsstation: 'Mobilitätsstationen',
  sonstiges: 'Sonstiges',
}
