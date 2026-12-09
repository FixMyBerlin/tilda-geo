/** URL `f` may coerce numeric ids; MapLibre promoteId may keep string tile ids. */
export const featureIdsEqual = (
  a: string | number | undefined | null,
  b: string | number | undefined | null,
) => a != null && b != null && String(a) === String(b)
