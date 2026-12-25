# roads_bikelanes pseudo-tags

External per-way data (CSV files), attached to the OSM tags in `osm2pgsql.process_way` before categorization.

The CSVs are in `/data/pseudoTagsData`. Three are downloaded at the start of a run:

- `mapillary_coverage.csv`, see [`mapillaryCoverageSource`](../../../pseudoTags/mapillaryCoverageSource/README.md)
- `infravelo_netz.csv`, see [`infraveloNetzSource`](../../../pseudoTags/infraveloNetzSource/README.md)
- `cycleway_oneway_corrections.csv`, see [`cyclewayOnewayCorrectionsSource`](../../../pseudoTags/cyclewayOnewayCorrectionsSource/README.md)

One is written at the end of the previous run:

- `is_sidepath_estimation.csv`, see [`pseudo_tags_sidepath`](../pseudo_tags_sidepath/README.md)

The settlement-area CSV is not part of it, see [`pseudo_tags_settlement_area`](../pseudo_tags_settlement_area/README.md) (disabled).

## Flow

1. **Build** — [`buildPseudoTagsFile.ts`](buildPseudoTagsFile.ts) merges the CSVs into one file, `pseudo_tags.bin`. Every processing run does this right before the topics (`index.ts`, 1–2 s). The CSVs stay the source: replace one between two runs and the next run uses it.
2. **Look up** — [`load_merged_pseudo_tags.lua`](load_merged_pseudo_tags.lua) reads the file into two number arrays and finds a way with a binary search. The arrays are FFI arrays of LuaJIT: a plain Lua table with two million entries would take about 635 MB and slow down the garbage collection during the whole run.
3. **Apply** — [`apply_pseudo_tags.lua`](apply_pseudo_tags.lua) sets the tags on the way. Ways with the same pseudo tags share one Lua table, so never change a table that comes from the lookup.

What the file holds is described in one place, at `writePseudoTagsFile` in `buildPseudoTagsFile.ts`. The test of the loader builds its files with that script, so a change on one side only fails there.

## When data is missing

- A missing, empty or broken **CSV** is logged (`[CSV] ERROR`) and left out. The run goes on without its tags.
- When the build itself fails (disk or memory full), the whole run stops before the first topic. The tables keep the data of the last run.
- A missing or incomplete **`pseudo_tags.bin`** stops `roads_bikelanes` before its tables are touched. It never comes from bad data, only from a skipped build, and without it all pseudo tags would be gone unnoticed.

## Add a pseudo tag

Read its CSV in `buildPseudoTagsFile.ts`, add the tag to the type `PseudoTags` and use it in `apply_pseudo_tags.lua`. The file format and the loader stay as they are.
