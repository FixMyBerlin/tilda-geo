import { z } from 'zod'
import { campaignCategories } from './utils/campaignCategorySelect'
import { recommendedActions } from './utils/recommendedActionSelect'
import { visibilityOptions } from './utils/visibilitySelect'

const InputDateTimeSchema = z
  .string()
  .or(z.date())
  .transform((val) => new Date(val))

const MaprouletteEnabled = z.object({
  enabled: z.literal(true),
  // ID of the MapRoulette challenge; `bun run maproulette-create` prints it for a new challenge, add it here by hand
  id: z.number().nullable().optional(),
  checkinComment: z.string(),
  checkinSource: z.string(),
  // The upload takes at most 40 000 tasks, longest ways first. `true` shows users a notice that shorter ways are missing.
  resultsLimited: z.boolean(),
})
const MaprouletteDisabled = z.object({ enabled: z.literal(false) })

const CampaignBaseSchema = z.object({
  id: z.string(),
  title: z.string(),
  pubDate: InputDateTimeSchema,
  visibility: z.enum(visibilityOptions),
  category: z.enum(campaignCategories),
  recommendedAction: z.enum(recommendedActions),
  mapUrl: z.url().optional(), // TILDA URL
  description: z.string(),
  task: z.string(),
  taskTemplate: z.string(),
})

export const CampaignSchema = CampaignBaseSchema.extend({
  maprouletteChallenge: z.discriminatedUnion('enabled', [MaprouletteEnabled, MaprouletteDisabled]),
})

export const CampaignMaprouletteSchema = CampaignBaseSchema.extend({
  maprouletteChallenge: MaprouletteEnabled,
})

export type CampaignType = z.infer<typeof CampaignSchema>
export type CampaignMaprouletteType = z.infer<typeof CampaignMaprouletteSchema>
