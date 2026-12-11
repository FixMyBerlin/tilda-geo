import { z } from 'zod'

// `NewChallenge` and `ChallengePatch` of https://maproulette.org/api/v3/openapi.json
export const NewChallengeSchema = z.strictObject({
  name: z.string().min(3).max(255),
  description: z.string().min(1), // Challenge level
  instruction: z.string().refine((val) => val.replace(/\n/g, '').length >= 150, {
    message: 'Instruction must be at least 150 characters long',
  }), // Task level
  difficulty: z.enum(['easy', 'normal', 'expert']),
  changeset_comment: z.string().min(1).max(255),
  changeset_source: z.string().max(255).nullable(),
  info_url: z.url().nullable(),
})
export type NewChallengeType = z.infer<typeof NewChallengeSchema>

export const ChallengePatchSchema = NewChallengeSchema.extend({
  visibility: z.enum(['public', 'unlisted']).optional(),
  // Merged into the existing metadata; `null` deletes a key
  metadata: z.record(z.string(), z.string().nullable()),
})
export type ChallengePatchType = z.infer<typeof ChallengePatchSchema>
