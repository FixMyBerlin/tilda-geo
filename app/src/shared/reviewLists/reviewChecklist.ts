import { z } from 'zod'

type ChecklistItem = { id: string; label: string; hint?: string }
type ChecklistTemplate = { title: string; description?: string; items: readonly ChecklistItem[] }

const FREIHALTUNG_BASIS = 'Hauszugänge, Fußwege, Feuerwehrzufahrten bleiben frei'
const SICHERHEIT_EINSEHBAR = 'Standort ist gut einsehbar; Beleuchtung vorhanden'

/**
 * Checklist templates by key: the Flächenfinder checklists for six bicycle measures ("Flächenfinder
 * Prüflisten für sechs Fahrradmaßnahmen"). An entry gets a copy (`createReviewChecklist`), so
 * changing a template here does not touch entries that already have one. Item `id`s are stable and
 * shared across templates for the same criterion: answers refer to them.
 */
export const REVIEW_CHECKLIST_TEMPLATES = {
  fahrradbuegel: {
    title: 'Fahrradbügel',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Ausreichend Fläche für die geplanten Stellplätze einschließlich Ein- und Ausparken und Rangieren',
      },
      {
        id: 'zugang',
        label: 'Zugang',
        hint: 'Barrierefrei erreichbar ohne Stufen; kurzer Weg zu Hauseingängen',
      },
      {
        id: 'befestigung',
        label: 'Befestigung',
        hint: 'Untergrund für eine sichere Verankerung der Bügel geeignet, z. B. versiegelte Fläche',
      },
      { id: 'freihaltung', label: 'Freihaltung', hint: FREIHALTUNG_BASIS },
      { id: 'sicherheit', label: 'Sicherheit', hint: SICHERHEIT_EINSEHBAR },
    ],
  },
  ueberdachte_abstellanlage: {
    title: 'Überdachte Fahrradabstellanlage',
    description:
      'Offene Anlage mit Wetterschutz, beispielsweise mit Anlehnbügeln oder Doppelstockparkern',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Ausreichend Fläche für die geplanten Stellplätze einschließlich Ein- und Ausparken, Rangieren und Dachhöhe bei z. B. Doppelstockparken',
      },
      {
        id: 'zugang',
        label: 'Zugang',
        hint: 'Barrierefrei erreichbar ohne Stufen; kurzer Weg zu Hauseingängen, Arbeitsstätten oder anderen Zielorten',
      },
      {
        id: 'bauliche_eignung',
        label: 'Bauliche Eignung',
        hint: 'Untergrund für Befestigung und Fundamente geeignet; Dachentwässerung umsetzbar',
      },
      {
        id: 'freihaltung',
        label: 'Freihaltung',
        hint: `${FREIHALTUNG_BASIS}; RAA und Dachhöhe behindern keine Sichtachsen`,
      },
      { id: 'sicherheit', label: 'Sicherheit', hint: SICHERHEIT_EINSEHBAR },
    ],
  },
  fahrradboxen: {
    title: 'Fahrradboxen',
    description: 'Einzeln abschließbare Stellplätze mit Witterungsschutz',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Ausreichend Fläche für die geplanten Boxen einschließlich Ein- und Ausparken, Rangieren und Türöffnen',
      },
      {
        id: 'zugang',
        label: 'Zugang',
        hint: 'Barrierefrei erreichbar ohne Stufen; kurzer Weg zu Hauseingängen, Arbeitsstätten oder anderen Zielorten oder Umstiegspunkten',
      },
      {
        id: 'bauliche_eignung',
        label: 'Bauliche Eignung',
        hint: 'Untergrund für Befestigung und Fundament geeignet; möglichst eben',
      },
      {
        id: 'freihaltung',
        label: 'Freihaltung',
        hint: `${FREIHALTUNG_BASIS}; wesentliche Sichtachsen bleiben frei`,
      },
      { id: 'sicherheit', label: 'Sicherheit', hint: SICHERHEIT_EINSEHBAR },
    ],
  },
  fahrradsammelgarage: {
    title: 'Abschließbare Fahrradsammelgarage',
    description: 'Gemeinsam genutzter, überdachter und abschließbarer Abstellbereich',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Ausreichend Fläche für die geplante Garage einschließlich Ein- und Ausparken, Rangieren und Türöffnen',
      },
      {
        id: 'zugang',
        label: 'Zugang',
        hint: 'Barrierefrei erreichbar ohne Stufen; kurzer Weg für die Nutzenden, ausreichend breite und leicht zu öffnende Tür',
      },
      {
        id: 'bauliche_eignung',
        label: 'Bauliche Eignung',
        hint: 'Untergrund für Befestigung und Fundament geeignet',
      },
      {
        id: 'freihaltung',
        label: 'Freihaltung',
        hint: `${FREIHALTUNG_BASIS}; wesentliche Sichtachsen bleiben frei`,
      },
      {
        id: 'sicherheit',
        label: 'Sicherheit',
        hint: 'Beleuchtung vorhanden; Fahrräder können in der Garage zusätzlich angeschlossen werden',
      },
    ],
  },
  lastenrad_anhaenger: {
    title: 'Lastenrad- und Fahrradanhängerstellplätze',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Stellflächen und Rangierbereiche passen zu den längeren oder breiteren Fahrzeugen',
      },
      {
        id: 'zugang',
        label: 'Zugang',
        hint: 'Barrierefrei erreichbar ohne Stufen; ausreichend breite Zufahrt ohne enge Kurven oder Durchgänge; kurzer Weg zu Hauseingängen oder Orten, an denen Kinder oder Lasten ein- und ausgeladen werden',
      },
      {
        id: 'bauliche_eignung',
        label: 'Bauliche Eignung',
        hint: 'Untergrund für Befestigung und Fundament geeignet; möglichst eben und tragfähig',
      },
      { id: 'freihaltung', label: 'Freihaltung', hint: FREIHALTUNG_BASIS },
      { id: 'sicherheit', label: 'Sicherheit', hint: 'Beleuchtung vorhanden' },
    ],
  },
  mobilitaetspunkt: {
    title: 'Mobilitätspunkt',
    description:
      'Standort mit mindestens zwei Angeboten, z. B. Fahrradparken, Lastenradverleih und weiteren Sharing-Angeboten',
    items: [
      {
        id: 'flaechengroesse',
        label: 'Flächengröße',
        hint: 'Ausreichend Fläche für die ausgewählten Module einschließlich Zugangs-, Rangier- und gegebenenfalls Erweiterungsflächen',
      },
      {
        id: 'anbindung',
        label: 'Anbindung',
        hint: 'Gut an Fuß- und Radwege sowie an ÖPNV oder wichtige Ziele im Quartier angebunden; barrierefrei erreichbar',
      },
      {
        id: 'bauliche_eignung',
        label: 'Bauliche Eignung',
        hint: 'Untergrund für Befestigung geeignet; möglichst eben (ohne Hangneigung)',
      },
      { id: 'freihaltung', label: 'Freihaltung', hint: FREIHALTUNG_BASIS },
      { id: 'sicherheit', label: 'Sicherheit', hint: 'Beleuchtung vorhanden' },
      {
        id: 'technik',
        label: 'Technik',
        hint: 'Benötigte Anschlüsse, etwa Strom für Ladeangebote, vorhanden oder herstellbar (je nach Modulen/ Angeboten)',
      },
      {
        id: 'betrieb',
        label: 'Betrieb',
        hint: 'Betreiberzuständigkeit grundsätzlich geklärt; Zugang für Wartung möglich',
      },
    ],
  },
} as const satisfies Record<string, ChecklistTemplate>

export type ReviewChecklistTemplateId = keyof typeof REVIEW_CHECKLIST_TEMPLATES

export const ReviewChecklistTemplateIdSchema = z.enum(
  Object.keys(REVIEW_CHECKLIST_TEMPLATES) as [
    ReviewChecklistTemplateId,
    ...ReviewChecklistTemplateId[],
  ],
)

export const ReviewChecklistAnswerValueSchema = z.enum(['YES', 'NO', 'UNCLEAR'])
export type ReviewChecklistAnswerValue = z.infer<typeof ReviewChecklistAnswerValueSchema>

export const REVIEW_CHECKLIST_ANSWER_LABEL = {
  YES: 'Ja',
  NO: 'Nein',
  UNCLEAR: 'Unklar',
} as const satisfies Record<ReviewChecklistAnswerValue, string>

/** Shape of `ReviewEntry.checklist`. */
const reviewChecklistSchema = z.object({
  templateId: z.string(),
  title: z.string(),
  description: z.string().optional(),
  items: z.array(z.object({ id: z.string(), label: z.string(), hint: z.string().optional() })),
  answers: z.record(
    z.string(),
    z.object({ value: ReviewChecklistAnswerValueSchema, userId: z.string(), at: z.string() }),
  ),
})
export type ReviewChecklist = z.infer<typeof reviewChecklistSchema>

export const createReviewChecklist = (templateId: ReviewChecklistTemplateId) => {
  const template = REVIEW_CHECKLIST_TEMPLATES[templateId]
  return {
    templateId,
    title: template.title,
    ...('description' in template ? { description: template.description } : {}),
    items: template.items.map((item) => ({ ...item })),
    answers: {},
  } satisfies ReviewChecklist
}

/** The stored checklist, or null when there is none or it does not parse. */
export const parseReviewChecklist = (value: unknown) => {
  const parsed = reviewChecklistSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/**
 * Flat export columns: the checklist title plus one column per item with the answer label (empty
 * while unanswered). Flat on purpose, so GIS tables can show it; no answerer IDs.
 */
export const reviewChecklistExportProperties = (checklist: ReviewChecklist) => {
  const properties: Record<string, string> = { tilda_checklist: checklist.title }
  for (const item of checklist.items) {
    const answer = checklist.answers[item.id]?.value
    properties[`tilda_checklist_${item.id}`] = answer ? REVIEW_CHECKLIST_ANSWER_LABEL[answer] : ''
  }
  return properties
}
