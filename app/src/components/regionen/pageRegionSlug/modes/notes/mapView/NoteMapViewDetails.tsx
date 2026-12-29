import { ArrowUturnLeftIcon } from '@heroicons/react/20/solid'
import { Tooltip } from '@/components/shared/Tooltip/Tooltip'
import type { NoteMapViewRow } from './compareNoteMapView'
import type { useNoteMapViewComparison } from './useNoteMapViewComparison'

const buttonClassName =
  'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1 text-sm font-medium text-gray-700 hover:bg-yellow-50 focus:ring-2 focus:ring-yellow-500 focus:outline-none'

const unavailableButtonClassName =
  'cursor-not-allowed rounded-md border border-gray-200 bg-gray-100 px-2 py-1 text-sm font-medium text-gray-500 focus:ring-2 focus:ring-yellow-500 focus:outline-none'

const headingClassName = 'mb-1 font-medium text-gray-900'

const describeChange = (
  { kind, title }: NoteMapViewRow,
  change: NoteMapViewRow['changes'][number],
) => {
  if (change.label && change.label !== title) return `, ${change.label}: „${change.note}“`
  const hasStyle = kind === 'category' || kind === 'dataset'
  return hasStyle ? ` mit Stil „${change.note}“` : `: „${change.note}“`
}

const takeOverLabel = ({ kind, status }: NoteMapViewRow) => {
  if (status !== 'missing') return 'Ändern'
  return kind === 'filter' ? 'Anwenden' : 'Einblenden'
}

const unavailableText = {
  category: 'Diese Kategorie oder diesen Stil gibt es in dieser Region nicht mehr.',
  dataset:
    'Diesen Datensatz gibt es in dieser Region nicht mehr oder er ist für Sie nicht freigegeben.',
  background:
    'Diese Hintergrundkarte gibt es in dieser Region nicht mehr oder sie ist für Sie nicht freigegeben.',
  filter: 'Dieser Filter ist hier nicht verfügbar.',
} as const

type RowProps = { row: NoteMapViewRow; onTakeOver: () => void }

const DifferenceRow = ({ row, onTakeOver }: RowProps) => (
  <li className="flex items-baseline gap-2 py-1.5">
    <p className="min-w-0 flex-1">
      <span className="font-medium text-gray-900">{row.title}</span>
      {row.context && ` in „${row.context}“`}
      {row.changes.map((change) => describeChange(row, change)).join('')}
    </p>
    {row.status === 'unavailable' ? (
      <Tooltip text={unavailableText[row.kind]} className="shrink-0">
        {/* Not `disabled`: the button has to take the focus to open the tooltip. */}
        <button type="button" aria-disabled className={unavailableButtonClassName}>
          Nicht verfügbar
        </button>
      </Tooltip>
    ) : (
      <button
        type="button"
        onClick={onTakeOver}
        aria-label={`${row.title}: ${takeOverLabel(row)}`}
        className={buttonClassName}
      >
        {takeOverLabel(row)}
      </button>
    )}
  </li>
)

const TitleList = ({ title, rows }: { title: string; rows: NoteMapViewRow[] }) =>
  rows.length > 0 && (
    <div>
      <h3 className={headingClassName}>{title}</h3>
      <ul className="list-disc pl-5">
        {rows.map((row) => (
          <li key={`${row.kind}-${row.id}`}>{row.title}</li>
        ))}
      </ul>
    </div>
  )

type Props = {
  id: string
  rows: ReturnType<typeof useNoteMapViewComparison>['rows']
  onTakeOverRow: (row: NoteMapViewRow) => void
  onTakeOverAll: () => void
  /** Only while the viewer is on a view taken over from a note. */
  onRestore: (() => void) | undefined
}

/** What the map showed when the note was written, against what it shows the viewer now. */
export const NoteMapViewDetails = ({
  id,
  rows,
  onTakeOverRow,
  onTakeOverAll,
  onRestore,
}: Props) => {
  const { missing, different, same, extra, unavailable } = rows
  const differences = [...missing, ...different, ...unavailable]
  const isSameView = differences.length + extra.length === 0
  // With one difference and nothing extra, the button of the row does the same.
  const showTakeOverAll = missing.length + different.length > 1 || extra.length > 0

  return (
    <section
      id={id}
      aria-label="Kartenansicht beim Schreiben des Hinweises"
      className="mt-1 w-full space-y-3 rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-sm text-gray-600"
    >
      <p>
        {isSameView
          ? 'Dieser Hinweis wurde mit derselben Kartenansicht erstellt, die Sie gerade sehen.'
          : 'Dieser Hinweis wurde auf Basis einer anderen Kartenansicht erstellt. Sie sehen also unter Umständen gerade andere Informationen auf Ihrer Karte.'}
      </p>
      {differences.length > 0 && (
        <div>
          <h3 className={headingClassName}>Aktiv, als der Hinweis geschrieben wurde…</h3>
          <ul className="divide-y divide-gray-950/10 border-y border-gray-950/10">
            {differences.map((row) => (
              <DifferenceRow
                key={`${row.kind}-${row.id}`}
                row={row}
                onTakeOver={() => onTakeOverRow(row)}
              />
            ))}
          </ul>
        </div>
      )}
      <TitleList
        title="Daten, die Sie aktiv haben, die beim Schreiben des Hinweises aber nicht aktiv waren…"
        rows={extra}
      />
      <TitleList title="Damals und aktuell aktiv…" rows={same} />
      {(showTakeOverAll || onRestore) && (
        <div className="flex flex-wrap gap-2">
          {showTakeOverAll && (
            <button type="button" onClick={onTakeOverAll} className={buttonClassName}>
              Ganze Kartenansicht übernehmen
            </button>
          )}
          {onRestore && (
            <button type="button" onClick={onRestore} className={buttonClassName}>
              <ArrowUturnLeftIcon className="size-3.5" aria-hidden />
              Zurück zur vorherigen Kartenansicht
            </button>
          )}
        </div>
      )}
    </section>
  )
}
