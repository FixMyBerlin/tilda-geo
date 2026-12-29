import { z } from 'zod'
import { afterthoughtSkipReasons } from '@/data/processingTypes/afterthoughts.const'

export const ProcessingMetaStatus = z.enum(['processing', 'postprocessing', 'processed'])

const TopicPhaseWindowSchema = z.object({
  start: z.string(),
  end: z.string(),
})

const TopicSkipReasonSchema = z.enum(['weekend', 'unchanged', 'process_only_topics'])

const TopicRanEntrySchema = z.object({
  lua: TopicPhaseWindowSchema.optional(),
  sql: TopicPhaseWindowSchema.optional(),
  diff: TopicPhaseWindowSchema.optional(),
})

const TopicSkippedEntrySchema = z.object({
  skipped: TopicSkipReasonSchema,
})

const TopicTimingEntrySchema = z.union([TopicRanEntrySchema, TopicSkippedEntrySchema])

const ProcessingTopicsMetaSchema = z.record(z.string(), TopicTimingEntrySchema)

const AfterthoughtSkipReasonSchema = z.enum(afterthoughtSkipReasons)

const AfterthoughtSkippedEntrySchema = z.object({
  skipped: AfterthoughtSkipReasonSchema,
})

const AfterthoughtEntrySchema = z.union([TopicPhaseWindowSchema, AfterthoughtSkippedEntrySchema])

const ProcessingAfterthoughtsMetaSchema = z.record(z.string(), AfterthoughtEntrySchema)

const TileCacheCountSchema = z.object({ tiles: z.number(), bytes: z.number() })

/** Written by `processing/steps/tileCacheStats.ts`. */
const TileCacheStatsSchema = z.object({
  collected_at: z.string(),
  duration_ms: z.number(),
  complete: z.boolean(),
  total: TileCacheCountSchema,
  empty_tiles: z.number(),
  other_files: z.number(),
  by_format: z.record(z.string(), TileCacheCountSchema),
  by_zoom: z.record(z.string(), TileCacheCountSchema),
  by_source: z.record(z.string(), TileCacheCountSchema),
  areas: z.array(TileCacheCountSchema.extend({ name: z.string() })),
})

export const isAfterthoughtSkipped = (
  entry: AfterthoughtEntry | undefined,
): entry is AfterthoughtSkippedEntry => entry !== undefined && 'skipped' in entry

/** Bun.SQL + JSON.stringify stored topics as a jsonb string scalar; unwrap for reads. */
const normalizeJsonbObjectInput = (value: unknown) => {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value) as unknown
  } catch {
    return {}
  }
}

const normalizeTopicsMetaInput = normalizeJsonbObjectInput
const normalizeAfterthoughtsMetaInput = normalizeJsonbObjectInput

const ProcessingRunRowSchema = z.object({
  id: z.number(),
  status: ProcessingMetaStatus,
  processing_duration: z.string().nullable(),
  osm_data_from: z.coerce.date().nullable(),
  processing_started_at: z.coerce.date(),
  processing_completed_at: z.coerce.date().nullable(),
  qa_update_started_at: z.coerce.date().nullable(),
  qa_update_completed_at: z.coerce.date().nullable(),
  topics: z.preprocess(normalizeTopicsMetaInput, ProcessingTopicsMetaSchema).catch({}),
  afterthoughts: z
    .preprocess(normalizeAfterthoughtsMetaInput, ProcessingAfterthoughtsMetaSchema)
    .catch({}),
  /** Only the detail query selects it. */
  tile_cache: TileCacheStatsSchema.nullish().catch(null),
})

export const parseProcessingRunRow = (row: unknown) => ProcessingRunRowSchema.safeParse(row)

export type ProcessingMetaStatus = z.infer<typeof ProcessingMetaStatus>
export type TopicPhaseWindow = z.infer<typeof TopicPhaseWindowSchema>
export type TopicSkippedEntry = z.infer<typeof TopicSkippedEntrySchema>
export type TopicTimingEntry = z.infer<typeof TopicTimingEntrySchema>
export type ProcessingTopicsMeta = z.infer<typeof ProcessingTopicsMetaSchema>
export type AfterthoughtSkippedEntry = z.infer<typeof AfterthoughtSkippedEntrySchema>
export type AfterthoughtEntry = z.infer<typeof AfterthoughtEntrySchema>
export type ProcessingAfterthoughtsMeta = z.infer<typeof ProcessingAfterthoughtsMetaSchema>
export type TileCacheStats = z.infer<typeof TileCacheStatsSchema>
export type ProcessingRunRow = z.infer<typeof ProcessingRunRowSchema>
