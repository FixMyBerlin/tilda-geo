# Overnight report, 2026-10-12 → 13

Status of the night's work on the `traffic-signs` worktree. Nothing is committed.

## 1. Performance of the traffic-sign steps

All runs on this Mac (10 cores), in this worktree's own Docker stack, database container limited to
4 GB RAM and 1 GB shared memory, osm2pgsql container limited to 3 GB. **Other sessions used the
machine the whole time (load 9–25 on 10 cores), so every time is an upper bound.**

Input: `germany-latest.osm.pbf` (2026-09-03) pre-filtered with osmium to highways and sign nodes
(47 s, 4.5 GB → 1.1 GB).

| Step                                    | Berlin  | NRW (bbox)                  | Germany                                     |
| --------------------------------------- | ------- | --------------------------- | ------------------------------------------- |
| Road-class ways                         | 107,000 | about 1 million rows staged | 4,118,000                                   |
| osm2pgsql with the new staging          | 7 s     | 34 s                        | 249 s                                       |
| Segments (intersection to intersection) | 2 s     | 17 s                        | 164 s → 5.65 million                        |
| Derived points and zone entrances       | 2 s     | 9 s                         | 54 s                                        |
| Zone areas (blocks)                     | 12 s    | 73 s, after a fix           | **failed: out of memory**                   |
| Staging tables                          | 65 MB   | 0.9 GB                      | 3.5 GB (node table 2.4 GB, 30 million rows) |
| Peak memory osm2pgsql                   | 130 MB  | 377 MB                      | 1.1 GB                                      |
| Peak memory database                    | 1.7 GB  | 4 GB (limit)                | 4 GB (limit, killed)                        |

Findings

1. **Everything up to the points is fine for Germany**: under 8 minutes under heavy load, 1.1 GB
   in osm2pgsql. For comparison, today's traffic-sign topic takes 184 s in production just to pick
   the sign nodes.
2. **Zone areas need chunks for Germany.** Building all blocks of the country in one
   `ST_Polygonize` was killed at the 4 GB limit. The same step fits for all of NRW (1.37 million
   segments, 35 s). Plan: one chunk per federal state from the `boundaries` table, blocks kept by
   the state their centre lies in. That is not a tile grid and needs no stitching.
3. **Shared memory, not disk, broke the block-to-zone join on NRW** ("could not resize shared
   memory segment"): the parallel hash join needs more than the container's 1 GB. Switched off
   parallel workers for that one statement; it then runs in 29 s. Production has 2 GB shared memory.
4. **Two tables were needlessly big** and are slimmed: segment ends no longer copy the geometry
   (619 MB → about 150 MB on NRW), the node table lost an unused index.
5. **A faster variant of the block-to-zone match exists** (probe points left and right of each zone
   street instead of a boundary-covers join): 7.6 s instead of 29 s in a first form, but that form
   counted streets inside a block; the corrected form gave the same result as the join and no
   reliable speed-up under tonight's load. Not adopted; worth one more look on a quiet machine.

Disk: 29 GB free at the start of the night, 18 GB at the low point during the Germany run, 22 GB
after dropping the test schema.

### Final code on all of Germany (sign points, 00:14, load 4–7)

Run after all packages and review fixes, same pre-filtered file, in a separate schema.

| Step                         | Time                                                          |
| ---------------------------- | ------------------------------------------------------------- |
| osm2pgsql with staging       | 163 s                                                         |
| Segments (5.65 million)      | 125 s                                                         |
| Node direction and placement | 80 s                                                          |
| Derived points               | 27 s                                                          |
| Merge                        | 7 s                                                           |
| Output                       | 21 s                                                          |
| **Total**                    | **about 7 minutes** (today's topic in production: 3 min 15 s) |

- Peak memory: osm2pgsql 1.1 GB, database 1.85 GB.
- Disk: 8.2 GB while the topic runs; about 4.7 GB stay afterwards for the weekend zone step and the
  verification tables (segments 1.9 GB, highways 1.3 GB, segment ends 1.3 GB). The node table
  (2.4 GB) is dropped at the end of the topic.
- Result: 929,768 rows = 380,126 sign nodes + 73,920 points from way tags + 475,722 zone
  entrances. 5,896 rows without a direction. 6,744 signs with no road within 20 m.
- Precedence: 2,015 way points and 7,147 zone entrances covered by a real sign node; 554 way
  points in conflict, of which **131 main-sign conflicts** (these get the hint) and 423 that
  differ only in supplementary signs.
- The hint and report steps were left out of this run (they write to shared tables), and the zone
  step was not run for Germany.

## 2. What was built

Built by Haiku agents (high effort), one package each, every package checked before the next
started. Everything is in the working tree of this worktree, uncommitted.

| Package                            | Result                                                                                      | Checked how                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Defects in the old topic           | 10 code defects fixed, YAML and CHANGELOG aligned                                           | 67 new Lua specs; Berlin run                                                                                                     |
| Staging, segments, node direction  | sign on the road: bearing of the way; sign beside the road: nearest road within 20 m        | Berlin: 2,576 rows unchanged, with direction 2,058 → 2,549, no tagged direction changed                                          |
| Derived points, precedence, output | one row per position with `columns`; side tables for covered, conflicting and unassigned    | Berlin: 2,534 sign nodes as before, 2,342 points from way tags, 12,044 zone entrances; produced = covered + conflict + surviving |
| Zone areas                         | weekend topic `trafficSignZones`, blocks per federal state, gaps as own areas               | Berlin: 2,943 areas, 886 gaps, no overlaps within a zone, identical ids over four runs, 13 s                                     |
| Hint and report                    | `trafficsign_conflict_node_vs_way` as hint-only id in `todos_lines`; `_trafficSigns_report` | Berlin: no other `todos_lines` row changed; idempotent over three runs                                                           |
| Map: sign cards                    | canvas cards, one column per facing direction, three fallback shapes, cache                 | seen in the browser on real tiles                                                                                                |
| Map: zones and Inspector           | style "Schilder und Zonen", zone and gap fills, Inspector for areas and derived points      | seen in the browser: areas, gaps, labels, OSM links to node and way                                                              |

State of the checks at the end: 802 Lua specs green; app Vitest 1,288 of 1,288 green; type-check,
lint and knip clean in `app/`; type-check and format clean in `processing/`.

### Code review and fixes

`/code-review` at high effort over the whole diff, ten findings, eight fixed:

1. **Unrelated signs counted as conflicts.** Any sign node with a different string on the same
   segment and direction suppressed the derived point and raised the hint — a `DE:222` node on a
   Fahrradstraße, a `city_limit` node on a `DE:306` road. Now only signs of one family can conflict
   (same sign number; the path signs 237–241 are one family) and `274[30]` equals `274-30`.
   Effect in Berlin: main-sign conflicts 35 → 0, supplement-only differences 27, derived way
   points 2,308 → 2,342. **The hint therefore fires nowhere in Berlin today.**
2. **Living streets flagged as gaps of the Tempo-30 zone around them.** A segment that is in another
   calming zone is no gap. Berlin: 1,122 → 886 gaps.
3. **Sign rows were shipped in every low-zoom tile** (row `minzoom` 0, layers start at 13). Now 13.
4. **A Tempo-10 zone sign was read as Tempo 30.**
5. **Every card reloaded and refetched its SVGs.** One cached image per sign now.
6. **Zone Inspector showed raw keys.** It now uses the labels of the zone table.
7. `oneway=true`, `1`, `reverse` were treated as two-way.
8. Each way's nodes were scanned twice in Lua.

Not fixed, on purpose:

- The zone topic has an empty Lua file, so the pipeline still runs an osm2pgsql pass for it that
  produces nothing. Removing it needs SQL-only topics in the pipeline (proposal 5 below).
- Zone entrances (`zone/<way>/…`) and zone areas (`zone/<class>/…`) share an id prefix, and the
  shared OSM-link helper has a special case for it. Changing the ids touches the contract between
  processing and app; your call.

### Found on the way, outside the feature

- **One missing table stopped the registration of all tile functions after it** (app start and
  post-processing hook). Fixed in `registerGeneralizationFunctions.server.ts`: missing tables are
  skipped. Without this the weekend zone table would have blocked other tables until Sunday.
- **Internal tables are public through the tile server.** Martin publishes everything in schema
  `public`; its catalogue lists `_parking_*` tables. Not changed.
- **The layer order is synced once per app start.** New layer ids make the map layers fail to
  mount until a restart ("Map layer order: no entry …").

### Not done, not verified

- The final sign-point code ran on all of Germany once (section 1); the hint, report and zone
  steps ran on Berlin only.
- The zone step for Germany was never run to the end; the per-state chunks are tested on Berlin
  only (with 102 districts as stand-in chunks). The band, merge and cut steps are not chunked.
- Diff mode (reference → fixed) was not run. The first diff after deploy will show every sign
  node as removed and added, because the ids changed from `node/<id>/<n>` to `node/<id>`.
- Multi-column cards, stacked Zusatzzeichen and the three fallback shapes were not looked at in
  the browser one by one; the unit tests cover the layout maths, nobody has seen those pixels.
- The highlight of a selected zone area looks wrong (a red line instead of the outline).
- The hint has no German title in the app ("trafficsign_conflict_node_vs_way (in Arbeit)"); a
  title needs either a campaign file or a small label map.
- The converter package was not changed; bracket variants such as `274.1[20]` show the base sign.
- `docs/Traffic-Signs-Workdoc.md` still describes parts of the plan as open that are built now.

## 3. Improving TILDA's processing as a whole

Source: production run data (`processing_runs`), a code review of `processing/`, and tonight's
measurements. Effects marked "estimate" are not measured.

Where the 85 minutes of a night go (production, run 593)

| Part                                                      | Time            |
| --------------------------------------------------------- | --------------- |
| `roads_bikelanes` Lua                                     | 52 min          |
| `roads_bikelanes` SQL                                     | 8 min           |
| `parking` SQL (three bboxes only)                         | 11 min          |
| eight small topics, each scanning the whole filtered file | 12 min together |
| afterthoughts (sidepath export 5 min, statistics 2 min)   | 7 min           |

Proposals, in the order I would do them

1. **Find the 17 minutes `roads_bikelanes` gained on 2026-10-06.** Its Lua step went from about
   38 to about 55 minutes between the morning and the evening run of that day and stayed there.
   No Lua of that topic changed in that window. Candidates: a rebuilt processing image with a
   different osm2pgsql (the Dockerfile installs it unpinned and runs `apt upgrade`), a larger
   sidepath CSV, load on the host. The run logs already contain the osm2pgsql version and the
   "Lookup cache built (N rows, X s)" line; comparing two nights answers it without a new run.
   Effort S.
2. **Pin the toolchain** (osm2pgsql, osmium, base image) in `processing.Dockerfile`, so timings
   stay comparable. Effort S.
3. **Measure inside `roads_bikelanes` before optimising it.** There is no timer in the Lua. Likely
   hot spots from reading the code: tag tables copied several times per way, every todo predicate
   evaluated for every way, the same geometry written to up to eight tables. Effort S to measure,
   M to fix; effect unknown until measured.
4. **One shared road graph.** Node-per-way table, intersections and segments exist twice (parking
   and now traffic signs), routing edges are not split at intersections at all. Build it once,
   let parking, traffic signs, routing and the CQI read it. Measured cost for Germany: about 4
   minutes for the node table and 3 minutes for the segments under load. Effort M.
5. **Small topics in one osm2pgsql pass.** Each of the eight small topics pays 30–75 s to scan the
   same file. One pass with several topic modules would save an estimated 3–6 minutes a night and
   makes a new topic nearly free. An earlier attempt to give each topic its own smaller file was
   reverted (documented in `processing/docs/per-topic-osmium-tag-filter.md`), so share the pass,
   not the filter. Effort M–L.
6. **Declare what each topic reads and produces.** Today the order is the array order in
   `topics.const.ts`; the weekend topic `landcover` silently feeds the nightly `roads_bikelanes`,
   parking reads the roads tables. Needed before topics share passes or data. Effort S–M.
7. **`SKIP_UNCHANGED` never fires in production** (0 skipped topics every night): it requires an
   unchanged download, and the Geofabrik file changes daily. Either hash each topic's real inputs
   or remove the mechanism. Effort S–M.
8. **Move slow-changing data off the nightly path**: `boundaries` and `places` to the weekend
   (about 2.5 minutes a night), sidepath export only when its inputs changed. Product decision on
   freshness. Effort S.
9. **Session settings for the big SQL steps**: `synchronous_commit = off` for processing sessions,
   per-step `work_mem` and parallel index builds, UNLOGGED for nightly intermediates. Note the
   limit found tonight: UNLOGGED tables are emptied when the database crashes, and parallel plans
   can exhaust shared memory. Effort S, effect unknown.
10. **New tables without an app deploy.** A new processing table needs a `TableId`, a
    generalisation entry, a source, export config and generated docs in the app (17 files mention
    `trafficSigns`), and the tile functions are created by the app at start. Generating that
    registration from the topic-docs YAML, or letting processing create the tile functions, makes
    new data cheap. Effort M.
11. **Typed columns for intermediates and join keys**, `tags jsonb` only for what the app shows.
    The prototype's staging tables do this already. Effort M–L.
12. **An end-to-end test on a small PBF fixture.** 102 Lua spec files exist, but no test asserts
    table contents after a run, and the SQL steps have no tests. Needed to refactor 4–6 safely.
    Effort M.

Also noticed

- `maxspeed_from_zone.lua` reads the speed from the wrong lookup list; a separate session is fixing it.
- `docs/VectorTiles-Minzoom-Maxzoom.md` points to files that no longer exist.
- `trafficSigns_errors` can never receive a row with today's sanitizers.

## 4. Follow-up, 2026-10-13 afternoon

Decided by Tobias and built: one PR to tilda-geo-private; new ids (zone areas `area/…`, zone
entrances `way/<way>/…`, no special case in the shared OSM-link helper); assumed speed zones with
`zone_source`; SQL-only topics in the pipeline (the zone topic no longer triggers an osm2pgsql
pass); selected zone areas get a tint.

Berlin after these changes: 13,929 sign rows (2,534 nodes, 2,342 from way tags, 9,053 zone
entrances — 2,991 fewer, because a tagged zone gets no entrance where it continues as an assumed
zone); 5,058 zone areas (2,943 tagged, unchanged in count and area; 2,115 assumed, 145 km²);
886 gaps, unchanged, 615 of them on a street that is in an assumed zone.

Zone step on the whole Brandenburg extract with both state boundaries complete (load 8–12):
30 s, database peak 2.0 GB. Chunks: Berlin 14,281 blocks, Brandenburg 28,091, outside all states
281 — together 42,653, the same number as one un-chunked pass. Extrapolated to Germany by road
ways (× 17.7): about 9 minutes; the largest single chunk would be North Rhine-Westphalia, whose
blocks were built in one piece in 35 s within 4 GB during the night.

Checks: 809 Lua specs, 1,295 app tests, type-check, lint, knip and format clean.

Not verified: the assumed-zone style and the tint of a selected area were not looked at in the
browser — port 5174 was taken by the dev server of the worktree `tilda-geo--regionen--static-data-db`,
which also has `DEV_PORT_SLOT=1`. Two worktrees share slot 1, so that app most likely talks to the database on port 5433, which is this worktree's database (not checked).

A mistake of mine during the night, without lasting effect: the Germany test runs used a second
schema with `search_path = perf, public`, so the `DROP TABLE IF EXISTS` of the staging tables hit
the tables in `public`. I rebuilt them with a Berlin run before continuing.

## 5. Simplification pass, 2026-10-14

After a review aimed at simpler code and decisions in one place:

- No zone entrance points: Berlin 13,929 → 4,876 sign rows (2,534 nodes, 2,342 from way tags); all
  other rows identical.
- Zone signs decided once, in Lua (`helper/zone_signs.lua`, exact sign numbers, so `325.2` is not a
  living zone); the SQL holds no sign numbers any more.
- The direction of a row is the column `slot`, no longer parsed from the id.
- No report table. Summary numbers are `NOTICE` lines in the log; signs without a road (43 in
  Berlin) and node-vs-way contradictions (27) are rows in `trafficSigns_errors`.
- Only the four staging tables the zone step reads stay after a run.
- App: no fallback for tiles without `columns`, the card image handler no longer depends on a list
  of subcategories.
- Zone areas, gaps and segments are identical to before; 821 Lua specs and 1,282 app tests pass.
