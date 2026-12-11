import { z } from 'zod'
import { maprouletteTagFixIds } from '../tagFix/maprouletteTagFixIds.const'
import { campaignCategories } from './utils/campaignCategorySelect'
import { recommendedActions } from './utils/recommendedActionSelect'
import { visibilityOptions } from './utils/visibilitySelect'

const InputDateTimeSchema = z
  .string()
  .or(z.date())
  .transform((val) => new Date(val))

const MaprouletteEnabled = z.object({
  enabled: z.literal(true),
  // ID of the MapRoulette Challenge (once created).
  // Added automatically by the script. To add manually, use https://maproulette.org/admin/projects to list all challenges, take the ID from the URL.
  id: z.number().nullable().optional(),
  checkinComment: z.string(),
  checkinSource: z.string(),
  // Results of this campaign are likey cut off
  // There is a limit of 50k tasks for a campaign. Some campaigns have more results and are cut of.
  // The results are ordered by length, shorter ways are cut of first.
  // This field is used to show a notice to users so they know this is likely to happen.
  resultsLimited: z.boolean(),
  // Tag fix campaign: its challenge gets only the ways of the rule's todo that have a safe suggestion,
  // each with the tag fix (cooperative work). MapRoulette API v3 cannot mix tasks with and without one yet.
  // The rules are in `@/server/maproulette/tagFixes.server.ts`.
  tagFix: z.enum(maprouletteTagFixIds).optional(),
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
