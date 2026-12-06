import { XMarkIcon } from '@heroicons/react/20/solid'
import { useDebouncedDraft } from '@/components/shared/hooks/useDebouncedDraft'
import type { MapFilterKey } from './mapFilterKeys'

type Props = {
  filterKey: MapFilterKey
  /** `''` for none. */
  text: string
  onChange: (text: string) => void
  disabled?: boolean
}

export const MapFilterText = ({ filterKey, text, onChange, disabled = false }: Props) => {
  const draft = useDebouncedDraft({
    value: text,
    onCommit: (next) => {
      const applied = next.trim() === '' ? '' : next
      if (applied !== text) onChange(applied)
    },
    wait: 400,
  })

  return (
    <div className="relative">
      <input
        type="search"
        aria-label={filterKey.label}
        placeholder="enthält …"
        value={draft.text}
        disabled={disabled}
        onChange={(event) => draft.change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') draft.flush()
        }}
        onBlur={draft.flush}
        className="block w-full rounded border-gray-300 py-1 pr-7 pl-2 text-sm focus:border-yellow-500 focus:ring-yellow-500 disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden"
      />
      {draft.text && !disabled ? (
        <button
          type="button"
          onClick={() => draft.commit('')}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-gray-400 hover:text-gray-600"
        >
          <XMarkIcon aria-hidden="true" className="size-4" />
          <span className="sr-only">Text löschen</span>
        </button>
      ) : null}
    </div>
  )
}
