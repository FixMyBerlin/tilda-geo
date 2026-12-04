import {
  REVIEW_STATUSES,
  type ReviewListStatusStyles,
} from '@/shared/reviewLists/reviewListStatusStyles'
import { matchesPropertyFilterConditions } from '../propertyFilter/propertyFilterCondition'
import type { ReviewListsModeParam } from './reviewListsModeParam'

export const reviewStatusFilterOptions = (styles: ReviewListStatusStyles) => [
  { value: 'all' as const, label: 'Alle' },
  ...REVIEW_STATUSES.map((status) => ({ value: status, label: styles[status].label })),
]

type ReviewEntryFilterProperties = {
  id: number
  status: string
  source: string
  authorName?: string | null
  authorOsmName?: string | null
  data?: Record<string, string>
}

/**
 * Status, source, property (`by`) and search filters of the review lists mode. The list and the
 * map both use it, so they show the same entries; the map extent filter is list-only.
 */
export const matchesReviewListFilters = (
  properties: ReviewEntryFilterProperties,
  mode: Pick<ReviewListsModeParam, 'status' | 'source' | 'by' | 'search'>,
) => {
  if (mode.status && properties.status !== mode.status) return false
  if (mode.source && properties.source !== mode.source) return false
  if (!matchesPropertyFilterConditions(properties.data, mode.by)) return false
  if (mode.search) {
    const haystack =
      `${properties.id} ${properties.authorName ?? ''} ${properties.authorOsmName ?? ''} ${JSON.stringify(properties.data ?? {})}`.toLowerCase()
    if (!haystack.includes(mode.search.toLowerCase())) return false
  }
  return true
}
