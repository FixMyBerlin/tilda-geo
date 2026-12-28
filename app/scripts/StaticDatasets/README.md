# Static Datasets

These scripts manage geodata files, which are made public or semi-public in tilda-geo.de as static datasets.

**See also:** [Uploads Documentation](../../../docs/Uploads.md) for how these datasets are served via the API and details on the how how `dataSourceType: 'local' | 'external'` are handled.

## Setup

- Configure the **repository root** [`.env`](../../.env) from [`.env.example`](../../.env.example). The app and CLI scripts under `app/` load that file via `bun --env-file=../.env` (see [`package.json`](../../package.json) scripts such as `dev`, `static-datasets-update`).
- **Atlas API keys (strict):**
  - `ATLAS_API_KEY` — required for `--env=dev` (calls the **local** app API only).
  - `ATLAS_API_KEY_STAGING` — required for `--env=staging` (no fallback to `ATLAS_API_KEY`).
  - `ATLAS_API_KEY_PRODUCTION` — required for `--env=production` (no fallback).
- **Target hosts:** `--env=dev` calls the local app (`http://127.0.0.1:5173`); `--env=staging` / `--env=production` call that environment of `--instance` (default `tilda`) from the registry in [`appInstances.const.ts`](../../src/components/shared/utils/appInstances.const.ts). The same origins end up in `mapRenderUrl`.
  - **Other instance (e.g. Flächenfinder):** `--instance=flaechenfinder --env=staging` with that instance's Atlas key in `ATLAS_API_KEY_STAGING`. Uploads share the S3 prefix `staging` with staging.tilda-geo.de, so same-named datasets overwrite each other's files.
- S3 credentials (`S3_KEY`, `S3_SECRET`, `S3_REGION`, `S3_BUCKET`) must be set in the **root** `.env` for uploads. The S3 prefix (`localdev` / `staging` / `production`) is chosen from `--env`, not from env vars.
- [Install Bun](https://bun.sh/docs/installation)
  - macOS `brew tap oven-sh/bun && brew install bun`
  - Archlinux `yay -S bun-bin`
- [Install manby](https://github.com/birkskyum/manby), a more modern Rust alternative to [tippecanoe](https://github.com/felt/tippecanoe), with MLT support — also listed under [Host binaries](../../README.md#host-binaries-local-vs-server)
  - `rustup toolchain install 1.98.1 && cargo +1.98.1 install manby --features mlt`
  - manby takes tippecanoe's options and makes the same tiles. We use it because it writes [MapLibre Tiles (MLT)](https://github.com/birkskyum/manby#maplibre-tiles), which tippecanoe cannot. The PMTiles files are smaller; the app reads the tile type from the PMTiles header.
  - `tileEncoding` in `meta.ts` picks the tiles per dataset: `'mlt'` (MapLibre Tiles, about 20 % smaller) or `'mvt'` (Mapbox Vector Tiles) for datasets that other apps load and that cannot read MLT yet (nudafa, Trassenscout, infravelo-apps, iD radnetz editor). Without `tileEncoding` the PMTiles stay MVT, and the script lists those datasets at the end with what to do.
- [GDAL](https://gdal.org) 3.8+ (`ogr2ogr`) for GeoPackage → GeoJSON and CRS/precision. Not needed for `bun run dev`.
  - macOS `brew install gdal`
- Setup [`tilda-static-data`](https://github.com/FixMyBerlin/tilda-static-data), see README.

## Update and add data

1. From `app/`, run `bun run static-datasets-update`. Without `--env`, the CLI prompts for the target environment. Pass `--env=dev`, `--env=staging`, or `--env=production` to skip the prompt.
2. Add file to `./geojson/region-<mainRegionSlug>`
   - Region-Subfolders are `region-<mainRegionSlug>` where the shorthand is usually the region slug. Whenever we have multiple regions like with `bb`, we use the "main slug" as folder name.
   - Dataset-Folders follow the pattern `<mainRegionSlug>-<customDatasetSlug>-<optionalDatasetSharedIdentifier>`
   - GeoJson-Files can have any unique name (without spaces).
3. Optional flags:
   - `--keep-tmp` to keep temporary files for debugging
   - `--folder-filter berlin-` to run only files where the Dataset-Folder includes "berlin-"
   - Example: `bun run static-datasets-update -- --env=staging --keep-tmp --folder-filter=berlin-`

### Make a dataset filterable

A dataset shows up in the map filter when its `meta.ts` has a `mapFilter` at the root that lists the properties of the data file to filter by (`dataSourceType: 'local'` only; an external source is not filterable). The filter belongs to the data, so it applies to every config (style) of the dataset:

```ts
export const data: MetaData = {
  …
  mapFilter: {
    keys: [
      'Bezirk',
      'Status',
      // Override what the script derives from the data
      { key: 'Baujahr', kind: 'enum' },
      { key: 'Anzahl_Stellplätze1', min: 0, max: 100, step: 5 },
      // Several values in one property: `routen_fernradweg: "Berlin-Dresden; Spreeradweg"`
      { key: 'routen_fernradweg', kind: 'list' },
      // Several ids in one property: `objectids: "1;557"`. This filter is only set from the inspector
      { key: 'objectids', kind: 'ids' },
    ],
  },
  configs: [ … ],
}
```

The upload script reads the values from the uploaded file and stores the result with every config; the app only reads it. Per key:

- all values are numbers (also as a string like `"24.0"`) → `number`: a range slider with min, max and a step (1 for whole numbers up to a span of 500, else 1, 2 or 5 times a power of ten); `min`, `max` and `step` override these
- up to 30 distinct values → `enum`: checkboxes with the sorted values
- more → `text`: a text the value contains
- `kind: 'list'`, only when set → checkboxes with the sorted items of all values: a value is split at `;` and each item trimmed (`"Berlin-Dresden; Spreeradweg"` is `Berlin-Dresden` and `Spreeradweg`). A feature matches when one of its items is checked. Translations of the values (`<dataset id>--<key>=<value>`) are per item.
- `kind: 'ids'`, only when set → a list of ids, separated by `;` without spaces (`"1;557"`). The filter menu does not offer it. The inspector shows each id of such a key as an entry that filters by it; without the kind, the ids are plain values. Entries have no texts of their own, so name the property well (`Linien`: 1, 557).
- `kind: 'enum' | 'list' | 'text' | 'number' | 'ids'` overrides the guess

A key no feature has and a key twice fail the upload of that dataset. Labels of keys and values come from `inspector.translations` (`<dataset id>--<key>--key`, `<dataset id>--<key>=<value>`), else the raw text. More: [map filter README](../../src/components/regionen/pageRegionSlug/mapFilter/README.md#static-datasets).

### Filter by a click on the legend

A legend entry with a `filter` sets the [map filter](../../src/components/regionen/pageRegionSlug/mapFilter/README.md#filter-from-the-legend-and-the-inspector) by a click. The key has to be in `mapFilter`; `condition` lists the values of the entry (`''` for features without a value) or is a range `{ min, max }` for a number:

```ts
legends: [
  {
    id: 'vorrangnetz',
    name: 'Radvorrangnetz',
    style: { type: 'line', color: '#E20026' },
    filter: { key: 'ist_radvorrangnetz', condition: ['Radvorrangnetz'] },
  },
]
```

An entry has one key. When the style derives a color from several properties, add one property for it in `transform.ts`. The upload of the dataset fails when the key or a value is unknown.

### Inspector rows

`inspector.rows` lists the rows of the inspector in their order:

```ts
inspector: {
  enabled: true,
  rows: [
    { key: 'strassenname', hideIfEmpty: true },
    { key: 'punkte', chart: punkteBalken },
    { group: 'Punkte im Detail', rows: [{ key: 'p_gesamt' }, { key: 'p_zustand' }] },
  ],
  translations,
}
```

- `rows: 'all'` shows every property in file order. With a list, the other properties are only under „Weitere Daten an diesem Element“.
- `hideIfEmpty: true` leaves the row out when the feature has no value. `0` and `false` count as empty. Use it for properties that only some features have, like edges and nodes in one file.
- `chart` draws the row as a chart, see the [charts README](../../src/components/regionen/pageRegionSlug/SidebarInspector/TagsTable/charts/README.md).
- `{ group, defaultOpen?, rows }` is a collapsible group, e.g. for the details below a chart. It starts closed unless `defaultOpen: true`. When the user toggles it, it stays that way for the next features until the page reloads. A group without any value is left out. Groups cannot hold groups.

`documentedKeys` and `charts` in older datasets are the deprecated form. Their uploads keep working, but the next upload is rejected and prints how to migrate to `rows`. The inspector shows the same before and after.

### Inspector hints

A field or value gets an info hint (the „i“ in the inspector) from `inspector.translations`: `<dataset id>--<key>--description` explains the field, `<dataset id>--<key>=<value>--description` one value and wins over the field hint. The text is plain text with inline markdown (`` `code` ``), no HTML. The field hint also shows on an empty value. Rows with their own rendering (charts, `relatedTildaFeatures` keys, composite rows like `maxspeed`) show no hint. These keys are no labels: the map filter and the missing translations list ignore them.

### Temporary files

Temporary files are stored at `scripts/StaticDatasets/_geojson_temp` and deleted after each run.
Use `--keep-tmp` to keep the files for debugging.

### Skipping files

- Region and dataset folders whose name starts with `_` are skipped

### Using compressed `.geojson.gz` Files

- In general we store the plain `.geojson` to have nice versioning and easy access to the contents
- When files are too big to store in Gihtub, we GZip them by hand
  ```
  gzip -f -9 …speeds.geojson
  ```
- The files are uncompressed and stored in the temp folder, then transformed, then processed (tippacanoe)

### Feature ids and deep links

- By default every feature gets a hash of its whole JSON as `feature.id`. It changes with every edit of the data, so deep links (`f=` in the URL) break with the next upload.
- For stable, readable ids set `featureIdKeys` in `meta.ts`, e.g. `['element_nr', 'ri']` → `0003_0124.01-0`. The upload writes the joined values to the property `_feature_id`, and the map reads it through MapLibre `promoteId`.
- The upload stops when a value is missing, an id repeats, or it contains characters other than letters, digits and `_ . : ~ -`.
- Link format: [Features-Parameter-Deeplinks.md](../../../docs/Features-Parameter-Deeplinks.md). Agents get a finished link from the MCP tool `map_dataset_feature_link`.

### Formatting & linting

- `bun run format` and `bun run lint` cover the scripts in `scripts/StaticDatasets`, not `geojson/`, which is a gitignored symlink to the `tilda-static-data` repo.
- Dataset files: run `bun fmt .` inside the dataset folder. It uses the config of the `tilda-static-data` repo.

## Delete existing database entries

The script will **not remove existing database configs** if the dataset folder was rename or removed.
