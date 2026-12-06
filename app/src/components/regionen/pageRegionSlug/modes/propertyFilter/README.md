# Property filters

Filters on the properties of features: which values a property may have, a number range, or a
text. Used by the review lists (`reviewLists/`, URL param `review.by`) and the map filter
(`../../mapFilter/`, URL param `filter.by`), which add their own value labels and units.

- `propertyFilterCondition.ts`: the condition as stored in the URL (values, `{ min?, max? }`,
  `{ q }`), matching (AND across properties, OR within one, a missing property is `''`) and the
  summary text of a button or chip.
- `PropertyFilterValues.tsx`: checkboxes for the values of a property, plus "Alle"; optionally
  with counts and collapsed after a number of rows.
- `PropertyFilterRange.tsx`: a number range, as a slider (whole numbers) or as inputs.
- `useShownPropertyFilterKeys.ts`: filters that are hidden until added, remembered per list in
  localStorage once they got a value.
- `../ModeFilterPopover.tsx`: the filter button and its panel, also used by the QA filters.
