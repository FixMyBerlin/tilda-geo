# Property filters

Filters on the properties of features: which values a property may have, a number range, or a
text. Used by the review lists (`reviewLists/`, URL param `review.by`). Built to be shared with the
map filter (`mapFilter/`, branch `claude/map-mode-filtering-sidebars-a30909`), which has the same
condition shape and rules.

- `propertyFilterCondition.ts`: the condition as stored in the URL (`string | string[]`,
  `{ min?, max? }`, `{ q }`), matching (AND across properties, OR within one, a missing property is
  `''`), the summary text of a button or chip, and small helpers.
- `PropertyFilterValues.tsx`: checkboxes for the values of a property, plus "Alle".
- `PropertyFilterRange.tsx`: a number range, as a slider (whole numbers, `RangeSlider`) or as
  inputs (any precision).
- `useShownPropertyFilterKeys.ts`: filters that are hidden until added, and remembered per list in
  localStorage once they got a value.
- `../ModeFilterPopover.tsx`: the closed filter button and the open panel, also used by the QA
  filters.

## When the map filter is rebased onto this

Switch the map filter to these pieces instead of its own copies:

| Map filter                                           | Shared                                                           |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| condition union in `mapFilterParam.ts`               | `zodPropertyFilterCondition`                                     |
| `mapFilterMatches` (tag part)                        | `matchesPropertyFilterCondition` (export it then)                |
| `conditionSummary`, `selectedValues`, `toggleValue`… | `propertyFilterConditionSummary` with its own `valueLabel`/units |
| `MapFilterValues.tsx`                                | `PropertyFilterValues` (add the collapse to 8 rows and "Andere") |
| number range with `RangeSlider`                      | `PropertyFilterRange`                                            |

`RangeSlider` and its test are copied unchanged from that branch, so the rebase sees the same files.
The map filter's own parts stay with it: folders, `_source`/`_confidence` sub-keys, documented values
with "Andere", the MapLibre expressions and the server counts.
