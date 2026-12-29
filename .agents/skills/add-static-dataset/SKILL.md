---
name: add-static-dataset
description: Add or update a static dataset (GeoJSON) in tilda-static-data and upload it through tilda-geo. Use for a new or changed geojson file, "statischer Datensatz", "Datensatz hinzufügen", uploads, StaticDatasets, meta.ts, transform.ts, legend or layer styles of a dataset, or static-datasets-update. Data edits happen on tilda-static-data main.
---

# Add Static Dataset

Adds a new static dataset folder to **`tilda-static-data`** and uses the `tilda-geo` upload pipeline to process it. In `tilda-geo`, `app/scripts/StaticDatasets/geojson` is a symlink to the regular `tilda-static-data` checkout; data edits happen there, on `main`.

## When to Use

- User wants to add a new GeoJSON dataset
- User mentions adding static data, geojson files, "uploads", or datasets
- User provides a geojson file path and wants it integrated

## Required Information

Extract from user prompt or ask if missing:

1. **Group folder** (e.g., `region-berlin`, `region-bb`) - parent folder name
2. **Sub-folder name** (e.g., `berlin-bezirke`) - dataset folder name (must be valid slug). **Must include region/group prefix**: for `region-berlin` use `berlin-<name>`, not just `<name>`
3. **GeoJSON file path** - absolute path to source file on disk
4. **Regions** - array of region slugs (e.g., `['infravelo']`, `['berlin']`)
5. **Optional**: transformation needs, style preferences, category, attribution, license

## Process

### 0. Work on `main` in the regular `tilda-static-data` checkout

Static dataset files live in the sibling repo **`tilda-static-data`**, not in `tilda-geo`. The symlink `app/scripts/StaticDatasets/geojson` points at `../../../../tilda-static-data/geojson`.

**Default: edit, commit and push directly on `main` of `../tilda-static-data`.** Do not create a `tilda-static-data` worktree and do not relink the symlink. Relinking makes every `tilda-geo` checkout that uses the symlink depend on a worktree, so we avoid it.

Before editing:

```bash
cd ../tilda-static-data
git switch main && git pull --ff-only
git status   # must be clean, or only hold your own changes
```

Commit data files in `tilda-static-data` (not in `tilda-geo`) and push to `main` when done.

**Exception: a large, long-running project** (many datasets, weeks of work, changes that must not reach `main` yet). Only then, after asking the user, create a worktree `../tilda-static-data--<branch>` and point the symlink of that one `tilda-geo` worktree at it:

```bash
cd ../tilda-static-data
git worktree add ../tilda-static-data--my-branch -b my-branch

cd ../tilda-geo--my-branch/app
rm -f scripts/StaticDatasets/geojson
ln -s ../../../../tilda-static-data--my-branch/geojson scripts/StaticDatasets/geojson
```

When the project is merged, point the symlink back from `app/` with `rm -f scripts/StaticDatasets/geojson && bun run static-datasets-link`. Note that `bun run type-check-deploy` always resets the symlink to the regular checkout, so relink after it while the worktree is in use.

### 1. Create Folder Structure

```bash
app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>/
```

**Important**: `/geojson` is a symlink into `../tilda-static-data`. Before creating folders, check that this checkout is on an up-to-date `main` (Step 0).

Create directory if group folder doesn't exist. Ensure sub-folder name follows naming convention (see Required Information above).

### 2. Prepare GeoJSON file

Run these **in order** on committed data files. **Never** reproject, round, or pretty-print coordinates in `transform.ts` — use ogr2ogr (steps 2.2 and 2.3) and the formatter (step 2.4) on the files instead. Host GDAL 3.8+ (`brew install gdal`); not required for `bun run dev`.

#### 2.1 Move

Move source file to:

`app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>/<FILENAME>.geojson`

This path resolves into `../tilda-static-data/geojson/...`.

#### 2.2 CRS → EPSG:4326

**Check:** Inspect the first coordinate pair after moving. For Germany, expect roughly lon **5–15**, lat **47–55**. Web Mercator (EPSG:3857) uses large meter values (e.g. ~1.5e6).

**Fix (only if not WGS84):** Reproject in place:

```bash
cd app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>
ogr2ogr -f GeoJSON -t_srs EPSG:4326 -lco COORDINATE_PRECISION=8 \
  <FILENAME>.geojson.tmp <FILENAME>.geojson \
  && mv <FILENAME>.geojson.tmp <FILENAME>.geojson
```

#### 2.3 Coordinate precision (max 8 decimals)

**Check:** Coordinates should have at most **8** decimal places (matches upload pipeline and API exports).

**Fix (only if more than 8):** Round in place (file must already be EPSG:4326):

```bash
cd app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>
ogr2ogr -f GeoJSON -lco COORDINATE_PRECISION=8 \
  <FILENAME>.geojson.tmp <FILENAME>.geojson \
  && mv <FILENAME>.geojson.tmp <FILENAME>.geojson
```

Upload runs `validateProjection` again on WGS84 bounds.

#### 2.4 Format

Run it inside the dataset folder. From `app/`, `bun fmt` skips these files because the folder is a symlink.

```bash
cd app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>
bun fmt .
```

#### 2.5 Gzip (if large)

**Check:** Uncompressed `.geojson` size **after** formatting.

- **> 6 MiB** (6 × 1024² bytes): compress so the folder ships only the archive:

```bash
cd app/scripts/StaticDatasets/geojson/<GROUP_FOLDER>/<SUB_FOLDER>
gzip -9 -f <FILENAME>.geojson
```

`gzip` replaces the file with `<FILENAME>.geojson.gz` and removes the plain `.geojson` (`-9` max compression, `-f` overwrite).

### 3. Create transform.ts (if needed)

Only if transformation required (**not** for CRS or coordinate precision — Step 2 only). Use helpers from `app/scripts/StaticDatasets/geojson/_utils`:

- `transformUtils.ts` - property transformations
- `defaultLayerStyles.ts` - default styling helpers
- `translateUtils.ts` - translation helpers

Example:

```typescript
import { FeatureCollection } from 'geojson'

export const transform = (data: FeatureCollection) => {
  // Use helper functions from _utils when possible
  return data
}
```

### 4. Create meta.ts

**Critical**: Research similar datasets in same group folder first.

**Before writing meta.ts**:

1. List all datasets in `<GROUP_FOLDER>/` directory
2. Read 2-3 similar `meta.ts` files (similar geometry type, similar purpose)
3. Infer patterns:
   - Category from similar datasets
   - Attribution patterns
   - License conventions
   - Style patterns
   - Inspector settings
4. If unclear, ask user to confirm or provide missing data

**Required fields** (from `app/scripts/StaticDatasets/types.ts`):

- `regions`: RegionSlug[] (required)
- `public`: boolean (required)
- `dataSourceType`: 'local' (required)
- `attributionHtml`: string (required)
- `configs`: Array with at least one config (required)
- `tileEncoding`: ask the user. `'mlt'` (MapLibre Tiles, about 20 % smaller) when only tilda-geo shows the dataset; `'mvt'` (Mapbox Vector Tiles) when another app loads the PMTiles file (nudafa, Trassenscout, infravelo-apps, iD radnetz editor cannot read MLT yet). Optional in `types.ts` because older datasets have no value (they stay MVT); always set it for new datasets. When you update an existing dataset without `tileEncoding`, ask the user and set it too, so the script's list of datasets without `tileEncoding` gets shorter

**Optional on `export const data`**:

- `dataUpdatedNote`: string
- `dataSourceMarkdown`: string
- `licence`: License type (see types.ts)
- `licenceOsmCompatible`: 'licence' | 'waiver' | 'no'
- `mapFilter`: `{ keys: [...] }` — makes the dataset filterable in the map filter (all its configs); list the properties of the data file (see `app/scripts/StaticDatasets/README.md`, "Make a dataset filterable"). Local datasets only.

**Config required fields**:

- `title`: string — main title of the sidebar row (the sidebar is narrow, keep it short; no date, that is `dataUpdatedNote`)
- `inspector`: `{ enabled: true, rows, translations }` or `{ enabled: false }`. `rows` is a list like `[{ key: 'name' }, { key: 'ref', hideIfEmpty: true }]` or `'all'`; charts and collapsible groups are in `app/scripts/StaticDatasets/README.md`, "Inspector rows". The upload rejects the deprecated `documentedKeys` and prints how to migrate
- `layers`: Layer[] (required)

**Config optional fields**:

- `category`: string | null — grouping key; titles/order are managed in Admin → Statische Datensatz-Kategorien (DB).
- `pretitle`: string — small context line above the title (source, network, district)
- `subtitle`: string — small explanation line below the title
- `description`: string
- `legends`: Legend[]; an entry with a `filter` filters the map by a click (README, "Filter by a click on the legend")

**Style/Legend**: If not specified, make best guess:

- Use `defaultLayerStyles()` from `_utils/defaultLayerStyles.ts` for simple cases
- For polygons: fill + outline
- For lines: colored line with width
- For points: circle markers
- Create appropriate legend entries

**Stripe / Schraffur (`fill-pattern`)**: For diagonal stripes over polygons, reuse the **existing map sprite** image id **`pattern-stripes`** (same hatch as private Parkflächen in `parkingLars_areas`; all icons are shown in `app/scripts/map-style/icons-overview.png`). Do not add a new sprite. Stack a **second** `fill` layer **above** the solid fill: `fill-color` `'rgba(0, 0, 0, 0)'`, `fill-opacity` around `0.5` (tune as needed), `fill-pattern` `'pattern-stripes'`. Skip `fill-outline-color` on the stripe layer if the base fill already defines an outline. Use a `filter` on the stripe layer when only some features should be hatched; if exports mix boolean `true` and string `'true'`, either use an `any` / `match` filter in `meta.ts` or normalize values in `transform.ts` (step 3) so the filter stays simple.

**Example structure**:

```typescript
import { MetaData } from '../../../types'
import { defaultLayerStyles } from '../../_utils/defaultLayerStyles'

export const data: MetaData = {
  regions: ['infravelo'], // From user or infer from group folder
  public: true,
  dataSourceType: 'local',
  tileEncoding: 'mlt', // Ask the user; 'mvt' if another app loads the PMTiles file
  attributionHtml: 'Source Name', // Ask if unclear
  licence: 'DL-DE/ZERO-2.0', // Infer from similar datasets
  configs: [
    {
      pretitle: 'Source or network', // Optional: shared context line above the title
      title: 'Dataset Name', // What distinguishes this row; no date (use `dataUpdatedNote`)
      // subtitle: 'Short explanation', // Optional line below the title
      categoryKey: 'berlin/misc', // Infer from similar datasets
      inspector: { enabled: false }, // Default unless specified
      layers: defaultLayerStyles(), // Or custom layers
    },
  ],
}
```

### 5. Verify Command

Check `app/scripts/StaticDatasets/updateStaticDatasets.ts` for correct params:

- `--folder-filter=<SUB_FOLDER_NAME>` (matches full path, so sub-folder name works)
- `--env=dev` (or staging/production; omit to be prompted)

**One-click command** from `app/` (replace `<SUB_FOLDER_NAME>` with actual folder name; `static-datasets-update` uses the **repository root** `.env` via `bun --env-file=../.env`, same as `bun run dev`):

```bash
bun run static-datasets-update -- --folder-filter=<SUB_FOLDER_NAME> --env=dev
```

Note: `updateDownloadSources.ts` is for WFS downloads (requires downloadConfig.ts). Use `updateStaticDatasets.ts` for local GeoJSON files.

### 6. Verify TypeScript Compilation

**Always run this after creating or modifying TypeScript files** (meta.ts, transform.ts, or any imports). From `app/` (same as Step 5):

```bash
bun run type-check-deploy
```

This temporarily removes the `geojson` symlink, runs TypeScript type-checking, and restores the symlink. It simulates the Docker build environment where symlinks aren't available, ensuring your code will compile correctly during builds.

## Validation

Before completing:

1. ✅ Folder structure created
2. ✅ GeoJSON prepared (**Step 2.1–2.5**: moved, EPSG:4326, ≤8 decimals, formatted, gzip if >6 MiB)
3. ✅ `transform.ts` only if needed — **never** for CRS (Step 2); `meta.ts` / `transform.ts` formatted (Step 2.4)
4. ✅ meta.ts follows type structure (check with TypeScript)
5. ✅ Similar datasets in group folder reviewed for patterns
6. ✅ Command verified and provided as one-click action
7. ✅ `bun run type-check-deploy` run successfully (see Step 6)

## References

- User-facing request template (DE, GitHub issue style): [ANFRAGE-STATISCHER-DATENSATZ.md](./ANFRAGE-STATISCHER-DATENSATZ.md)
- Types: `app/scripts/StaticDatasets/types.ts`
- Examples: `app/scripts/StaticDatasets/geojson/region-berlin/*/meta.ts`
- Utils: `app/scripts/StaticDatasets/geojson/_utils/`
- Deep links to single features: set `featureIdKeys` in `meta.ts` ([README](../../../app/scripts/StaticDatasets/README.md#feature-ids-and-deep-links)); links come from the MCP tool `map_dataset_feature_link`
- Update script: `app/scripts/StaticDatasets/updateStaticDatasets.ts`
