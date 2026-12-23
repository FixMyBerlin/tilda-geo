import { z } from 'zod'
import {
  DEFAULT_OEPNV_SHARES,
  OEPNV_CATEGORY_KEYS,
} from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/oepnvCategories'
import {
  WEIGHT_GROUPS,
  WEIGHT_LABELS,
} from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/spaceFinderDefaults'
import { MODIFIER_MAX_POINTS } from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/weightScale'
import {
  DEFAULT_ZIELORT_SHARES,
  ZIELORT_CATEGORY_KEYS,
} from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/zielortCategories'
import { VariantFactorConfigSchema } from './factorConfigSchema'
import type { MergedFactorConfig } from './mergeFactorConfig'

// A partial factor config for callers without the factor editor (admin MCP). It offers the fields
// of the editor within the range its sliders can show, and rejects unknown keys: a typo in a
// weight would otherwise be stored and silently ignored by the worker.

const criterionWeight = z.number().min(0).max(1).optional()
const modifierWeight = z
  .number()
  .min(0)
  .max(MODIFIER_MAX_POINTS / 100)
  .optional()

const weightShape = Object.fromEntries(
  WEIGHT_GROUPS.flatMap(({ label, criteria, modifiers }) => [
    ...criteria.map(
      (key) =>
        [key, criterionWeight.describe(`${WEIGHT_LABELS[key]} (${label}, criterion)`)] as const,
    ),
    ...modifiers.map(
      ({ key, direction }) =>
        [
          key,
          modifierWeight.describe(`${WEIGHT_LABELS[key]} (${label}, modifier: ${direction})`),
        ] as const,
    ),
  ]),
)

const sharesSchema = (keys: readonly string[], defaults: Record<string, number>) =>
  z
    .strictObject(Object.fromEntries(keys.map((key) => [key, z.number().min(0).max(100)])))
    .refine(
      (shares) => Object.values(shares).reduce((sum, value) => sum + value, 0) === 100,
      'The shares must add up to 100.',
    )
    .optional()
    .describe(`Percent per category, all keys, sum 100. Default ${JSON.stringify(defaults)}.`)

export const FactorConfigPatchSchema = VariantFactorConfigSchema.pick({
  vegetation_direction: true,
  platz_direction: true,
  max_cyclepath_dist_m: true,
  exclude_carriageways: true,
  exclude_courtyards: true,
  intersection_radius_m: true,
  parken_radius_m: true,
  tempo30_tolerance_m: true,
  fussgaengerzone_radius_m: true,
  bestand_default_diameter_m: true,
  versiegelung_saettigung_pct: true,
  min_score_threshold: true,
  min_area_m2: true,
})
  .extend({
    weights: z.strictObject(weightShape).optional(),
    eigendaten_weights: z
      .record(
        z.string(),
        z
          .number()
          .min(0)
          .max(MODIFIER_MAX_POINTS / 100),
      )
      .optional()
      .describe('Strength per "Eigene Daten" dataset of the Planungsgebiet, key = dataset id.'),
    zielort_category_shares: sharesSchema(ZIELORT_CATEGORY_KEYS, DEFAULT_ZIELORT_SHARES),
    oepnv_category_shares: sharesSchema(OEPNV_CATEGORY_KEYS, DEFAULT_OEPNV_SHARES),
    bewohnerbedarf_saettigung_ew: z
      .number()
      .min(0)
      .nullable()
      .optional()
      .describe('Residents for the full bonus; null = back to the census suggestion.'),
  })
  .strict()

export type FactorConfigPatch = z.infer<typeof FactorConfigPatchSchema>

/**
 * Applies a patch to a full config: `weights` and `eigendaten_weights` are merged per key, every
 * other field replaces the old value. The result goes through the same save functions as a draft
 * of the factor editor, so the census marker is set like there (see `stripAutoSaettigung`).
 */
export const applyFactorConfigPatch = (
  base: MergedFactorConfig,
  patch: FactorConfigPatch,
  userDatasets: { id: string }[],
) => {
  const { weights, eigendaten_weights, bewohnerbedarf_saettigung_ew, ...fields } = patch
  const next = { ...base, ...fields } as MergedFactorConfig
  if (weights) next.weights = { ...base.weights, ...weights } as Record<string, number>
  if (eigendaten_weights) {
    const known = new Set(userDatasets.map(({ id }) => id))
    const unknown = Object.keys(eigendaten_weights).filter((id) => !known.has(id))
    if (unknown.length > 0) {
      throw new Error(`eigendaten_weights: the Planungsgebiet has no dataset ${unknown.join(', ')}`)
    }
    next.eigendaten_weights = { ...base.eigendaten_weights, ...eigendaten_weights }
  }
  if (bewohnerbedarf_saettigung_ew !== undefined) {
    next.bewohnerbedarf_saettigung_auto = bewohnerbedarf_saettigung_ew === null
    next.bewohnerbedarf_saettigung_ew = bewohnerbedarf_saettigung_ew ?? undefined
  }
  return next
}
