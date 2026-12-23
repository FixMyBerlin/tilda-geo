# Map filter

Narrows the data on the map: what matches keeps its style, the rest is drawn in grey. Product description: [docs/Modes-Concept-Summary.md](../../../../../../docs/Modes-Concept-Summary.md#karte).

## The rule

A filter belongs to a **data set**, a table of the processing (`bikelanes`, `parkings`, …) or a static upload, not to a mode or a category: a filter on `bikelanes` applies in every mode and every category that shows bikelanes. A feature matches when every condition of its data set matches (AND); a condition on a tag matches when one of its values does (OR). A missing tag is `''` and only matches "Ohne Angabe". A style can draw only part of a table (public and private parking are both `parkings`), so the filter offers the values of the whole table.

What does not match is drawn in grey (`mapFilterRestLayers.ts`). The grey layers are made from the layers of the active style: same place, same zoom range, but thinner and smaller than the matches at every zoom. So what the style does not draw (private parking in the style for public parking) is not grey either.

Grey features can be hovered, clicked and selected like all others, where the style and its source allow it. Under the mouse a feature in color wins over a grey one, only an area does not win over a grey line or point on it (`withoutRestBehindMatches`). The inspector says above the table which attributes do not match (`NoticeMapFilter`).

The URL param `filter` is one JSON object:

```ts
{
  by: { bikelanes: { surface: ['asphalt'], width: { min: 2 }, name: { q: 'haupt' } } },
  unmatched: 'hidden',
  off: true,
}
```

- `by`: the conditions per data set, in the shape of the review list filters (`../modes/propertyFilter/`) plus `'*'` for "any value the topic doc does not list".
- `unmatched`: `'hidden'` when the map leaves out what does not match. Without it, that is drawn in grey and can be clicked. Summieren ignores it for its own layers.
- `off`: `true` when the whole filter is switched off ("Filter aktiv" in the menu of the filter button, which is dark then). The map shows everything and the conditions stay. Setting or changing one switches the filter on again, taking one out does not (`mapFilterParamAfterChange`).

While the filter is off, a legend entry that is not set previews what its click does: all conditions plus its own.

## Which tables and tags

The tables with `mapFilter: true` in their topic doc, named by its `shortTitle` or `title`. Of these every tag, in the way its format and values suggest: documented values are checkboxes, a number is a slider, anything else a text search. Where that does not fit, the attribute in `topic-docs/**/*.yaml` says so with `mapFilter` ([README](../../../../../../topic-docs/README.md#attribute-property-reference)). The build of the topic docs resolves this (`scripts/topic-docs-build/mapFilter.ts`); the app only adds the labels and the feature `id`.

Some features of `parkings` and `bicycleParking_points` were made from an area, which the map draws as a shadow below them (`mapFilter: { shadowOf }` in the topic doc of the area table). The filter does not offer these area tables: they follow the filter of their table, and an area that does not match is always hidden, never grey. Two differences to `parkings` show:

- By a tag the areas do not have (`side`), all of them are hidden.
- `capacity` of an area is the value from OSM. Most have none, and the line has an estimate; a line can also be a part of the area with a part of its `capacity`. So a filter on `capacity` can hide the area of a line that matches, and rarely keep one without its line.

## One rule, three places

The map expression, the SQL of the counts (`server/mapFilter/`) and `mapFilterMatches` are built from the same checked conditions (`mapFilterConditions.ts`) and must select the same features. The tests only compare the map with `mapFilterMatches`. The SQL and `mapFilterMatches` trim a value, the map does not, and the map's `to-number` reads more as a number than the SQL number pattern (`"1e3"`); processing writes neither, so they agree on the data.

A `list` tag ([what it is](../../../../../scripts/StaticDatasets/README.md#make-a-dataset-filterable)): MapLibre can neither split nor trim, so the map looks for `;<item>;` in `;<tag>;` with and without one space on either side of the item. Tables have no `list` tag, so the SQL has none.

## Limits

- Below the zoom `interactivityConfiguration` sets for a table its tiles only hold the styling keys: the map shows the table unfiltered and the chip says from which zoom the filter applies.
- The PMTiles of a static dataset leave out objects at low zooms, so hits can be missing on the map. The chip shows `ZoomInfoIcon` and says from which zoom all are there (`../zoomHint/`, read from the `strategies` in the metadata of the file). Very short lines also go missing at low zooms, which the file does not record.
- Counts only from zoom 11 on and only for tables; the server knows nothing of the static datasets.
- A heatmap and texts along a line have no grey version.
- Labels of a table that come from another table (`parkings_labels`, `boundaryLabels`) are not filtered.

## Static datasets

A static dataset is filterable when its `meta.ts` has a `mapFilter` ([how](../../../../../scripts/StaticDatasets/README.md#make-a-dataset-filterable)); the upload script stores the resolved keys, values and ranges with every config, the app derives nothing from the data.

## Filter from the legend and the inspector

Legend entries and inspector values are shortcuts into this filter: the mouse over one previews it on the map, a click sets or removes it.

| Entry                                        | Preview   | Set or remove                  |
| -------------------------------------------- | --------- | ------------------------------ |
| Legend entry                                 | hover     | click                          |
| Route or linked OSM element in the inspector | hover     | click                          |
| Any other inspector value                    | ⇧ + hover | ⇧ + click, or click its funnel |

A plain click on an inspector value can already do something else, e.g. open its hint, so those need ⇧, which also shows their funnels. Once any filter is set and not paused, hover alone previews them and shows the funnel. With the keyboard, Tab reaches an entry or funnel and Enter sets it, without a preview.

In the code every entry stands for a _patch_: the conditions it adds, in the shape of `by`, e.g. `{ bikelanes: { surface: ['asphalt'] } }` (`mapFilterPatch.ts`). `useMapFilterPatch` previews and toggles it.

- The preview changes only the map. Chips, counts and the link change when the patch is set.
- Set values join the values of their tag (OR). A range replaces the one of its tag.

### Legend entries

An entry of a table filters when it has a `filter` in the style config: `{ table, key, condition }`. All entries of a legend share one key, because conditions on different keys must all match, while the values of several entries add up (a range replaces the one before). An entry has no `filter` when one condition cannot say what it shows: several tags decide, a number is missing, or it needs another key than the rest of its legend. `legendFilters.test.ts` checks that the style draws the table and it knows the key and values, that each value has the color of its entry on the map, that no other documented value has it, and that every number the map draws is in an entry.

It is greyed out when nothing in the view matches it together with the conditions on the other tags (`useLegendMapFilter`). This uses the counts, which know the table but not the style: in the style for public parking, private parking counts too.

An entry of a static dataset has only `{ key, condition }` in `meta.ts` ([how](../../../../../scripts/StaticDatasets/README.md#filter-by-a-click-on-the-legend)); `staticDatasetLegends` adds the dataset as `table`. The upload script checks key and values (`legendFilterProblems`). The entries of a legend may use different keys, which combine with AND, and are never greyed out (see [Limits](#limits)).

### Inspector values

A value filters when the filter of its data set can take it: documented values, list items and ids, but no numbers, free text or missing values (`inspectorValuePatch`). Rows with a renderer of their own (max speed, signs, colours, …) do not filter.

It filters the data set of its feature only. A route or a linked OSM element filters every table on the map that has the tag (`useMapFilterPatchOnMap`).

## Id lists

Some tags hold ids, often several in one value (kind `ids`): `route_relations`, the feature `id` and properties a static dataset declares as such. Only the inspector sets them: the menu does not offer them, and their chip only takes ids out.

An id matches between two of `;`, `,` and `:`, so `278848` does not match `2788485`, and `radnetz_berlin:Vorrangnetz` matches as a whole (`mapFilterIdNeedles`). The chip shows the name of a route (`useRouteRelationLabels`), any other id as it is.

## Modes

The mode panels keep their own filters for their own layers; Summieren takes the map filter into its sums. Its own layers have no preview: there the legend entry of a table only sets the filter, while static datasets preview as in every mode. See [calculator/README.md](../modes/calculator/README.md).
