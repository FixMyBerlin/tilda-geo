import { useDebouncer } from '@tanstack/react-pacer'
import { useState } from 'react'

type Options = {
  /** The stored text, e.g. a URL param. */
  value: string
  onCommit: (text: string) => void
  wait: number
}

/**
 * The text of an input whose value is stored elsewhere (a URL param). The input shows what is
 * typed at once and stores it after a pause, or at once on `flush` (Enter, blur) and `commit`.
 * A change of the stored value from elsewhere (back button, a removed filter) replaces the
 * text; the echo of an own write does not.
 */
export const useDebouncedDraft = ({ value, onCommit, wait }: Options) => {
  const [text, setText] = useState(value)
  const [seenValue, setSeenValue] = useState(value)
  const [writtenValue, setWrittenValue] = useState(value)
  if (value !== seenValue) {
    setSeenValue(value)
    if (value !== writtenValue) setText(value)
  }

  const write = (next: string) => {
    setWrittenValue(next)
    onCommit(next)
  }
  const debouncer = useDebouncer(write, { wait })

  return {
    text,
    change: (next: string) => {
      setText(next)
      debouncer.maybeExecute(next)
    },
    flush: () => debouncer.flush(),
    /** Drops a pending text. */
    commit: (next: string) => {
      debouncer.cancel()
      setText(next)
      write(next)
    },
  }
}
