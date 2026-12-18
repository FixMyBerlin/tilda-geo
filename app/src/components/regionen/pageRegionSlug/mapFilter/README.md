# Map filter

Narrows the data on the map: what matches keeps its style, the rest is drawn in grey. Product description: [docs/Modes-Concept-Summary.md](../../../../../../docs/Modes-Concept-Summary.md#karte).

## The rule

A filter belongs to a **data set**, a table of the processing (`bikelanes`, `parkings`, …) or a static upload, not to a mode or a category: a filter on `bikelanes` applies in every mode and every category that shows bikelanes. A feature matches when every condition of its data set matches (AND); a condition on a tag matches when one of its values does (OR). A missing tag is `''` and only matches "Ohne Angabe". A style can draw only part of a table (public and private parking are both `parkings`), so the filter offers the values of the whole table.

`filter` URL param: the conditions per data set, the shape of the review list filters (`../modes/propertyFilter/`) plus `'*'` for "any value the topic doc does not list": `{ by: { bikelanes: { surface: ['asphalt'], width: { min: 2 }, name: { q: 'haupt' } } } }`.

## One rule, three places

The map expression, the SQL of the counts (`server/mapFilter/`) and `mapFilterMatches` are built from the same checked conditions (`mapFilterConditions.ts`) and must select the same features. The tests only compare the map with `mapFilterMatches`. The SQL and `mapFilterMatches` trim a value, the map does not, and the map's `to-number` reads more as a number than the SQL number pattern (`"1e3"`); processing writes neither, so they agree on the data.

A `list` tag ([what it is](../../../../../scripts/StaticDatasets/README.md#make-a-dataset-filterable)): MapLibre can neither split nor trim, so the map looks for `;<item>;` in `;<tag>;` with and without one space on either side of the item. Tables have no `list` tag, so the SQL has none.

## Limits

- Below the zoom `interactivityConfiguration` sets for a table its tiles only hold the styling keys: the map shows the table unfiltered and the chip says from which zoom the filter applies.
- Counts only from zoom 11 on and only for tables; the server knows nothing of the static datasets.
- Labels of a table that come from another table (`parkings_labels`, `boundaryLabels`) are not filtered.

## Static datasets

A static dataset is filterable when its `meta.ts` has a `mapFilter` ([how](../../../../../scripts/StaticDatasets/README.md#make-a-dataset-filterable)); the upload script stores the resolved keys, values and ranges with every config, the app derives nothing from the data.

## Hover and click: legend and inspector

A legend entry or an inspector value stands for a patch (`mapFilterPatch.ts`): conditions in the shape of `by`. Hovering or focusing it previews the patch on the map only (`useMapFilterPatch`, `map-filter-preview-store.ts`); the chips and counts stay with the link. A click toggles the patch in the `filter` param: values join the values of their tag (OR), a range replaces the condition of its tag.

- Legend: an entry with a `filter` (`{ table, key, condition }` in the style config). It is greyed out when the counts find none of its features in the view that match the conditions on the other tags (`useLegendMapFilter`). The counts know the table, not the style, so the private parking of a public style still counts. `legendFilters.test.ts` checks that key and values are valid for the table, and, where a layer picks its color by value (parking), that the map draws each value in the entry's color.
- Inspector: a route of a way (`route_relations`) and an OSM element of a static dataset (the TILDA feature `id`) patch every table on the map that has the tag (`useMapFilterPatchOnMap`).

`route_relations` and `id` are id lists (kind `ids`): a value matches when it stands between two of `;`, `,` and `:`, so `278848` does not match `2788485`, and `radnetz_berlin:Vorrangnetz` matches as a whole group (`mapFilterIdNeedles`). They are set from the inspector, not offered to add, and their chip only takes entries out. The chip shows a route with its name (`useRouteRelationLabels`), any other entry as it is. Every TILDA table has the `id` key, though no topic doc lists it, and SQL reads it from its own column.

## Modes

The mode panels keep their own filters for their own layers; Summieren takes the map filter into its sums, but its map has no preview: there a legend entry only sets the filter. See [calculator/README.md](../modes/calculator/README.md).
