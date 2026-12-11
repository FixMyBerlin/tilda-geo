import type { Feature } from 'geojson'
import { setTagsCooperativeWork } from './setTagsCooperativeWork'

type TaskFeature = Feature & { id: string; properties: { osmIdentifier: string } }

/**
 * The tasks of a tag fix challenge: only those with a safe suggestion, each with its `cooperativeWork`.
 * MapRoulette API v3 takes a tag fix only if every task of the challenge has one.
 */
export const tagFixTaskFeatures = <T extends TaskFeature>(
  features: T[],
  rawTagsByTodoId: Map<string, Record<string, string>>,
  setTags: (rawTags: Record<string, string>) => Record<string, string>,
) =>
  features.flatMap((feature) => {
    const rawTags = rawTagsByTodoId.get(feature.id)
    if (!rawTags) return []
    const cooperativeWork = setTagsCooperativeWork(
      feature.properties.osmIdentifier,
      setTags(rawTags),
    )
    return cooperativeWork ? [{ ...feature, cooperativeWork }] : []
  })
