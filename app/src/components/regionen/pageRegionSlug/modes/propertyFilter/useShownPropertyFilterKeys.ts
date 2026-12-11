import { useState } from 'react'
import { z } from 'zod'
import type { PropertyFilterConditions } from './propertyFilterCondition'

const readKeys = (storageKey: string) => {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(storageKey)
    return z
      .array(z.string())
      .catch([])
      .parse(raw ? JSON.parse(raw) : [])
  } catch {
    return []
  }
}

const writeKeys = (storageKey: string, keys: string[]) => {
  try {
    if (keys.length === 0) localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, JSON.stringify(keys))
  } catch {
    // localStorage blocked or full: the filters are just forgotten
  }
}

/**
 * Which property filters a filter row shows when they are hidden until added. A filter shows when
 * it was added in this session, when it was used before (remembered in localStorage under
 * `storageKey`), or when it has a condition (e.g. from a shared link). Setting a value remembers the
 * key; `remove` forgets it. Mount the owner with `key={storageKey}` so a new key reads its storage.
 */
export const useShownPropertyFilterKeys = (
  storageKey: string,
  conditions: PropertyFilterConditions | undefined,
) => {
  const [rememberedKeys, setRememberedKeys] = useState(() => readKeys(storageKey))
  const [addedKeys, setAddedKeys] = useState<string[]>([])

  const saveRemembered = (keys: string[]) => {
    setRememberedKeys(keys)
    writeKeys(storageKey, keys)
  }

  return {
    shownKeys: new Set([...rememberedKeys, ...addedKeys, ...Object.keys(conditions ?? {})]),
    add: (key: string) => setAddedKeys([...addedKeys, key]),
    remember: (key: string) => {
      if (!rememberedKeys.includes(key)) saveRemembered([...rememberedKeys, key])
    },
    remove: (key: string) => {
      setAddedKeys(addedKeys.filter((added) => added !== key))
      saveRemembered(rememberedKeys.filter((remembered) => remembered !== key))
    },
  }
}
