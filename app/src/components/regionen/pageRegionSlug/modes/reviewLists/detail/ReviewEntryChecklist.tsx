import { useMutation } from '@tanstack/react-query'
import { getErrorMessage } from '@/components/shared/toast/toastError'
import { setReviewEntryChecklistAnswerFn } from '@/server/review-lists/review-lists.functions'
import {
  REVIEW_CHECKLIST_ANSWER_LABEL,
  type ReviewChecklist,
  type ReviewChecklistAnswerValue,
} from '@/shared/reviewLists/reviewChecklist'
import { ReviewEntryButtonGroup } from './ReviewEntryButtonGroup'

type Props = {
  regionSlug: string
  entryId: number
  checklist: ReviewChecklist
  onSaved: () => Promise<unknown>
}

const ANSWER_OPTIONS = Object.entries(REVIEW_CHECKLIST_ANSWER_LABEL).map(
  ([value, label]) => [value as ReviewChecklistAnswerValue, label] as const,
)

/**
 * Prüfkriterien of a review entry, styled like "Attribute des Eintrags". Clicking the pressed
 * answer again removes it.
 */
export const ReviewEntryChecklist = ({ regionSlug, entryId, checklist, onSaved }: Props) => {
  const setAnswer = useMutation({
    mutationFn: ({ itemId, value }: { itemId: string; value: ReviewChecklistAnswerValue | null }) =>
      setReviewEntryChecklistAnswerFn({ data: { regionSlug, entryId, itemId, value } }),
    onSuccess: onSaved,
  })

  return (
    <section>
      <h3 className="mb-1.5 text-xs font-medium text-gray-900">Prüfkriterien: {checklist.title}</h3>
      {checklist.description ? (
        <p className="mb-1.5 text-xs text-gray-500">{checklist.description}</p>
      ) : null}
      <ul className="divide-y divide-gray-950/10 overflow-hidden rounded-md border border-gray-950/10 text-xs">
        {checklist.items.map((item) => {
          const current = checklist.answers[item.id]?.value ?? null
          return (
            <li key={item.id} className="space-y-1.5 px-2.5 py-2">
              <div>
                <p className="font-medium text-gray-900">{item.label}</p>
                {item.hint ? <p className="text-gray-500">{item.hint}</p> : null}
              </div>
              <ReviewEntryButtonGroup
                label={item.label}
                options={ANSWER_OPTIONS}
                value={current}
                onSelect={(value) =>
                  setAnswer.mutate({ itemId: item.id, value: value === current ? null : value })
                }
                disabled={setAnswer.isPending}
              />
            </li>
          )
        })}
      </ul>
      {setAnswer.isError ? (
        <p className="mt-1.5 text-sm text-red-700" role="alert">
          {getErrorMessage(setAnswer.error, 'Die Antwort konnte nicht gespeichert werden.')}
        </p>
      ) : null}
    </section>
  )
}
