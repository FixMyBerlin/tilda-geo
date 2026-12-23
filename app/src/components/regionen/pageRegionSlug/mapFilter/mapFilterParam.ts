import { isEqual } from 'es-toolkit'
import { z } from 'zod'
import {
  compactPropertyFilterConditions,
  zodPropertyFilterConditions,
} from '../modes/propertyFilter/propertyFilterCondition'

/**
 * The `filter` URL param: `{ by: { <dataset>: { <tag>: <condition> } } }`. A dataset is a table
 * (`mapFilterDatasets.const.ts`, its name is the id) or a static dataset (`static-<upload>`).
 * The conditions are the ones of the review list filters (`propertyFilterCondition.ts`), plus
 * `'*'` among the values for "any value the topic doc does not list". A feature matches when
 * every condition of its dataset matches. The param is the same in every mode.
 *
 * `off` pauses the filter: the conditions stay, but the map shows everything.
 * `unmatched: 'hidden'` hides what does not match instead of drawing it in grey.
 */
export const zodMapFilterParam = z.object({
  by: z.record(z.string(), zodPropertyFilterConditions).optional().catch(undefined),
  off: z.literal(true).optional().catch(undefined),
  unmatched: z.literal('hidden').optional().catch(undefined),
})

export type MapFilterParam = z.infer<typeof zodMapFilterParam>

/** The value for a missing tag. */
export const mapFilterMissingValue = ''

/** The value for "any value the topic doc does not list". */
export const mapFilterOtherValue = '*'

/** Without conditions that narrow nothing and datasets without conditions; without any, nothing. */
export const compactMapFilterParam = (param: MapFilterParam) => {
  const by = Object.fromEntries(
    Object.entries(param.by ?? {}).flatMap(([datasetId, conditions]) => {
      const kept = compactPropertyFilterConditions(conditions)
      return kept ? [[datasetId, kept] as const] : []
    }),
  )
  if (Object.keys(by).length === 0) return undefined
  return {
    by,
    ...(param.off && { off: param.off }),
    ...(param.unmatched && { unmatched: param.unmatched }),
  }
}

/**
 * The param after its conditions changed. Who sets or changes a condition wants to see it on the
 * map, so that ends a pause. Taking a condition out does not.
 */
export const mapFilterParamAfterChange = (current: MapFilterParam, next: MapFilterParam) => {
  const { by } = compactMapFilterParam(next) ?? {}
  if (!by) return undefined
  const onlyRemoved = Object.entries(by).every(([datasetId, conditions]) =>
    Object.entries(conditions).every(([key, condition]) =>
      isEqual(condition, current.by?.[datasetId]?.[key]),
    ),
  )
  return compactMapFilterParam({ ...current, by, off: onlyRemoved ? current.off : undefined })
}
