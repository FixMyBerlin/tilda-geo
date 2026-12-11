# Region modes

A region has a shared map and extra pages that reconfigure the UI around it. The default map stays `/regionen/<region>`. Hinweise, Qualitätssicherung, Prüflisten, the Flächenfinder, Summieren, and Messen are their own routes. They show up in the main navigation when the region has the matching data (notes flags, at least one QA config, review lists, a category with a dataset to sum) or, for the Flächenfinder, the region flag; Messen is in every region. Members can open Prüflisten before the first list exists so they can create one.

Who may open and change what per mode: [Permissions.md](./Permissions.md).

URL keys and filters: [Modes-URL-State-Contract-And-Optimizations.md](./Modes-URL-State-Contract-And-Optimizations.md). Selection `f`: [Features-Parameter-Deeplinks.md](./Features-Parameter-Deeplinks.md).

| Mode               | URL                                 |
| ------------------ | ----------------------------------- |
| Map (default)      | `/regionen/<region>`                |
| Hinweise           | `/regionen/<region>/hinweise`       |
| Qualitätssicherung | `/regionen/<region>/qa`             |
| Prüflisten         | `/regionen/<region>/prueflisten`    |
| Flächenfinder      | `/regionen/<region>/flaechenfinder` |
| Summieren          | `/regionen/<region>/summieren`      |
| Messen             | `/regionen/<region>/messen`         |

Switching modes keeps map position and layer configuration. Each mode stores its filters in one JSON search object (`notes`, `qa`, `review`, `space`, `sum`, `measure`) and restores them when you come back.

## Karte

The map has a filter that belongs to the data, not to a mode, like the layer selection: it applies in every mode. The filter button next to the button of the categories lists the data on the map by data set (one per table, or one static dataset), then the attributes of one; its search finds an attribute in all of them. A pick adds a chip on the map; the chip opens the values (checkboxes with how many elements of the map view have each), a text field or a range. Attributes are combined with AND, the values of one attribute with OR. What does not match is greyed out on the map. A chip of a data set that is switched off turns grey and stays. The mode panels keep their own filters for their own layers (QA cells, Hinweise, Prüfeinträge). Details: [`mapFilter/README.md`](../app/src/components/regionen/pageRegionSlug/mapFilter/README.md).

Summieren takes the map filter into its sums by default ("Kartenfilter berücksichtigen" in its filter line); its own filter stays separate.

## Shared panel

The right `ModePanel` has a heading, a collection selector (QA config, Prüfliste, or — for internal Hinweise — Ordner; read-only only for OSM Hinweise), a filter bar (search, chips or status, current map view vs all), and a list of compact previews. On desktop the panel sits on the map edge and is resizable.

The inspector still shows the selected feature. Hovering a list row draws a mode-accent ring on the map (clamped to the viewport when the geometry is off-screen). Clicking the map or a row writes `f`, scrolls the row into view, and opens details. Hover does not select.

| Feature                     | Default map                                                                            | Dedicated mode                                           |
| --------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Hinweise                    | Inspector "new note" tools navigate into the mode. No note markers on the default map. | Yes. OSM and/or TILDA folders; one collection at a time. |
| Qualitätssicherung          | No                                                                                     | Yes only                                                 |
| Prüflisten                  | No                                                                                     | Yes only                                                 |
| Summieren (area calculator) | No. The former "Summieren: …" layers are gone from the category UI.                    | Yes only                                                 |
| Messen (lengths and areas)  | No                                                                                     | Yes only                                                 |

## Hinweise

Lists the region's notes. OSM and TILDA internal notes are independent region flags. When both are off, Hinweise is hidden from the primary menu. When one is on, the collection dropdown shows only that source. When both are on, OSM appears as one (public) row in the same dropdown as the TILDA folders; `notes.key` is `'osm'` or a folder id, and the list/map never mix the two. Search, extent, and chips live in `notes`. Pins render only in this mode. From the default-map inspector, "new note" still jumps here (`notes.new` compose pin).

OSM notes are public. Internal notes are member-only. The Hinweise route is member-only when the region has only internal notes (OSM also on keeps the page open for guests, who only see OSM).

Internal notes are grouped into **Ordner** (`NoteFolder`), the same collection pattern as Prüflisten: many-to-many with regions (a folder can be shared across several region views of the same customer, e.g. one customer with several region cut-outs), one URL `key` selects the active folder, and the panel header has the create / rename / delete menu. A note lives in exactly one folder; the folder's regions are the note's regions — there is no separate `Note.regionId`. Every region that had internal notes enabled when the folders migration ran starts with one folder named "Allgemein"; regions created after that start empty and must create a first folder before "Neuer Hinweis" is available. Deleting a folder is blocked while it has notes, and a shared folder can only be unlinked in `/admin/note-folders`. Moving a note to another folder happens in the note detail view; the URL follows the note to its new folder. The map layer, list, and download always scope to the active folder only.

Admin: `/admin/note-folders` assigns folders to regions, mirroring `/admin/review-lists`.

## Qualitätssicherung

`/qa` is the only place QA layers and the area list exist. Pick a config, filter by status / users / search / extent, work the list. Details stay in the inspector.

Bookmarks that still carried the old in-map QA query params are steered here.

### Status

Each area has a **system** status from nightly comparison of reference vs current counts, and optionally a **user** status from a person.

System: `GOOD` (green), `NEEDS_REVIEW` (yellow), `PROBLEMATIC` (red), `TRUSTED_EDITOR_CHANGE` (blue, »Gut (Vertrauensliste)«). No evaluation paints gray.

User (overrides the system color when set):

- `OK_STRUCTURAL_CHANGE` — OK, construction or structural change
- `OK_REFERENCE_ERROR` — OK, wrong reference data
- `OK_QA_TOOLING_ERROR` — OK, QA geometry or definition error (teal in the UI)
- `NOT_OK_DATA_ERROR` — not OK, current data needs a fix
- `NOT_OK_PROCESSING_ERROR` — not OK, processing needs a fix

Absolute difference is checked before percent. If `|absoluteDifference|` is at most `QaConfig.absoluteDifferenceThreshold`, the effective system status is `GOOD` even when the percent looks worse.

### What nightly processing does

First run on an area always writes a system evaluation. After that it writes a new row only when the effective system status changed, or when a user decision must be cleared.

- Structural-change and reference-error OK stay forever.
- Tooling-error OK and both NOT_OK values stay until the effective system status becomes `GOOD`. Then the user fields are cleared (`userStatus`, `body`, `userId` null).
- Users never set system status. `NEEDS_REVIEW` is system-only.

Nightly rules, including the trusted-editor check: [QA-Documentation.md](./QA-Documentation.md). Code: [`qaEvaluationRules.ts`](../app/src/server/qa-configs/evaluation/qaEvaluationRules.ts) (`getQaUpdateDecision`). Map coloring and cache: [QA-Map-Status-Payload.md](./QA-Map-Status-Payload.md). Parking freeze baseline: [QA-Freeze.md](./QA-Freeze.md).

New configs are created in admin. The source table needs a string `id`, comparison counts, and polygon geometry. Set `mapTable` to that table.

## Summieren

The area calculator. Draw one or more areas on the map; the panel sums the values of the selected dataset inside them (e.g. parking spaces, area) and breaks them down by property. Tools are shown icon-only in the header switcher until they are active.

- **Datasets** are a list owned by the mode ([`calculatorDatasets.const.ts`](../app/src/components/regionen/pageRegionSlug/modes/calculator/calculatorDatasets.const.ts)), not categories. A dataset is a folder of tables that are summed together, and a region offers the folders of its categories: "Parkraum" (`parkingTilda`; parking lines along the streets and parking lots), "Straßen & Wege" (`bikelanes` or `roads`; cycling infrastructure, streets and paths) and "Fahrrad- & Mikromobilitätsparken" (`bicycleParking`; one feature per kind (bicycle, cargo bike or e-scooter parking and bike sharing station) with its own capacity, grouped by `kind`; a mixed OSM object is split into one feature per kind; a feature without a known capacity counts only as an "Anlage", not in the parking spaces; mobility hubs are not summed). A folder opens narrowed by its default filter, each part of it removed with one click: Parkraum to the public parking along the streets, Straßen & Wege to the cycling infrastructure. The lines, areas and points of the selected dataset are only on the map in this mode.
- **The sum** is computed on the server from the whole dataset, whatever the map shows: a feature that crosses the border of an area counts with the share that lies inside ([Measure.md](Measure.md)). Parking spaces are shown as whole numbers, rounded down (34.6 is 34, 34.9 is 35). It updates when an area is finished, not while dragging.
- **On the map** only the selected dataset is shown: the categories are hidden while the mode is open, their settings stay. Everything outside the drawn areas is dimmed, so the dataset is visibly cut at the border.
- **Filter:** a click on a value of the breakdown narrows the sum to features with that value (several tags combine); the other features are faded on the map.
- **Darstellung:** the features can be colored by one of the properties of the breakdown; the values in the panel then carry the color and are the legend.
- **Nothing is stored.** Dataset, filter, coloring and areas live in the URL in one param (`sum`), so a calculation is shared by its link. The areas stay in the URL when switching to another mode and are back when returning.
- **Open to everyone** who can see the region.
- While the mode is open, map clicks belong to drawing: the inspector does not open.
- **Undo and redo** on the map (buttons, Cmd/Ctrl+Z) cover drawing, changing and deleting areas. The steps are kept in memory for this mode only and are gone after a reload.

Old links keep working: `draw` becomes `sum.areas`, and a "Summieren: …" layer switched on in `config` opens this mode with the matching filter ([`migrateLegacyCalculatorSubcategories.server.ts`](../app/src/server/regions/migrateLegacyCalculatorSubcategories.server.ts)).

## Messen

Measure lengths and areas on the map. Open to everyone who can see the region, in every region. Details: [`modes/measure/README.md`](../app/src/components/regionen/pageRegionSlug/modes/measure/README.md).

- **Shapes:** any number of lines and areas. "+ Linie" and "+ Fläche" in the panel start one; the first click on the map starts a line. The panel lists every measurement with its value (areas with their perimeter) and the totals; the map labels each shape, and every side of the selected one.
- **Aerial image:** the mode shows the best aerial image for the place by itself and brings the previous background back when it is left. Another background can be picked while measuring.
- **Loupe:** while a corner is placed or dragged, a loupe in the corner of the map shows the spot enlarged, with a crosshair on the point that is measured.
- **Nothing is stored.** The measurements live in the URL in one param (`measure`) and stay there in other modes.
- **Summieren:** when the mode is opened from Summieren (or the other way round) and has no areas yet, the areas are copied over once. After that both modes change their areas independently.
- While the mode is open, map clicks belong to drawing: the inspector does not open.

## Prüflisten

GeoJSON lists of candidates (points, lines, polygons, including Multi\*). Pick a list, set status, comment. Lists live in the database, can be assigned to several regions, and support upload/download. Members can draw new entries and edit geometry. Source is upload or manual.

While the geometry of an entry is edited, undo and redo on the map (buttons, Cmd/Ctrl+Z) step through the changes to that entry; every step is saved like an edit. The steps are separate from those of Summieren and end with the edit session. Creating and deleting an entry cannot be undone. While a new entry is drawn, undo takes back the last corner.

UI names: **Prüfliste** / **Prüfeintrag**. Status and comments exist. A richer evaluation workflow is still placeholder-level. Admin: `/admin/review-lists`.

## Flächenfinder

Scores hexagons of a Planungsgebiet to find candidate areas for new bike parking (Abstellanlagen). It is always member-only, and only available when the region has the flag `spaceFinderEnabled` switched on (D8). The flag defaults to `false`; admins switch it on per region in the region form ("Flächenfinder aktiv"). Unlike the other modes it cannot be derived from data, because the worker that produces the results only runs on some instances. The flag also applies to admins and to the server functions, not only to the route.

- **Collection:** Planungsgebiete (areas) with their Varianten. A Variante is a copy of a Gebiet's factor weights and thresholds that can be calculated on its own. Duplicating a Variante seeds the copy from its parent. Creating or duplicating shows a confirmation toast.
- **Study area drawing:** "Eigenes Gebiet" draws one polygon on the map like Summieren: the first click starts it, corners and edges are changed directly, and undo and redo cover the steps of the current drawing session. When an existing Gebiet is edited, drawing starts from its saved area, so it can be changed instead of redrawn. "Gebiet verwerfen" throws the whole drawing away and starts a new one (undo brings it back during the session); when editing, "Änderungen am Gebiet verwerfen" goes back to the saved area. Map clicks belong to drawing meanwhile.
- **Result layer:** the hexagons of the active Variante's latest run, coloured by score (`score`), with an opacity (`opacity`; 0 hides the layer) and a "Gesuchte Fläche" filter (`minArea`).
- **Candidates:** with the selection tool on, clicking a hexagon adds it to a candidate list that can be exported as GeoJSON. Selections are stored per run in `sessionStorage` ([`space-finder-candidates-store.ts`](../app/src/components/regionen/pageRegionSlug/hooks/mapState/space-finder-candidates-store.ts)), so they survive reloads of the tab but not a new session.

The creator of a Gebiet or Variante is kept for attribution only. It is cleared when the user is deleted. A region with Planungsgebieten cannot be deleted.
