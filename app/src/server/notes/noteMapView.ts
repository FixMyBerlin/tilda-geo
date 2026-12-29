import { z } from 'zod'
import {
  compactMapFilterParam,
  zodMapFilterParam,
} from '@/components/regionen/pageRegionSlug/mapFilter/mapFilterParam'

/**
 * What the map showed when an internal note was written. Only what was switched on, by id and not
 * as the `config` URL param: ids stay readable when the categories of a region change.
 *
 * Add new fields as optional: a stored view that does not parse is read as `null`.
 */
export const zodNoteMapView = z.object({
  categories: z.array(
    z.object({
      id: z.string(),
      subcategories: z.array(z.object({ id: z.string(), style: z.string() })),
    }),
  ),
  /** Keys of the `data` URL param. */
  datasets: z.array(z.string()),
  background: z.string(),
  // `zodMapFilterParam` drops conditions it does not know; without any left there is no filter.
  filter: zodMapFilterParam.transform(compactMapFilterParam).optional(),
})

export type NoteMapView = z.infer<typeof zodNoteMapView>
