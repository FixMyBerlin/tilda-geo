/**
 * MapRoulette cooperative work (tag fix) that sets `setTags` on one OSM element,
 * or `undefined` when there is nothing to set.
 * Format: https://learn.maproulette.org/en-US/documentation/creating-cooperative-challenges/
 */
export const setTagsCooperativeWork = (osmIdentifier: string, setTags: Record<string, string>) => {
  if (Object.keys(setTags).length === 0) return undefined

  return {
    meta: { version: 2, type: 1 },
    operations: [
      {
        operationType: 'modifyElement',
        data: {
          id: osmIdentifier,
          operations: [{ operation: 'setTags', data: setTags }],
        },
      },
    ],
  }
}
