/**
 * Afterthought ids + skip reasons for the processing run.
 * Hand-mirrored in app/src/data/processingTypes/afterthoughts.const.ts (which adds German labels);
 * sync of the KEYS is enforced by app/src/server/processing/afterthoughts.const.sync.test.ts.
 */
export const afterthoughtIds = [
  'statistics',
  'campaign_counts',
  'sidepath_export',
  'feature_history_bikelanes',
  'feature_history_schools',
] as const
export type AfterthoughtId = (typeof afterthoughtIds)[number]

export const afterthoughtSkipReasons = [
  'failed',
  'unchanged',
  'roads_bikelanes_skipped',
  'missing_tables',
  'no_settlement_areas_table',
  'topic_skipped',
  'partial_run',
  'older_osm_data',
] as const
export type AfterthoughtSkipReason = (typeof afterthoughtSkipReasons)[number]
