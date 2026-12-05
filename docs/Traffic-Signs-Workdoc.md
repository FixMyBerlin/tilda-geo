# Traffic signs — workdoc

> Branch `traffic-signs` (worktree `tilda-geo-traffic-signs`), 4 commits on `develop` @ `f577707c7`
> (rebased 2026-12-05). Private draft PR: https://github.com/FixMyBerlin/tilda-geo-private/pull/29.
> This document replaces `HARMONIZATION_PLAN.md` and the Cursor plans `traffic-sign-icons-map-plan` and
> `traffic-sign-processing-adoption`.
> **Status 2026-12-04:** built, reviewed twice, processed on the develop db (Berlin + Brandenburg) and checked
> in the browser. Current state, numbers and what is still open: [§2](#2-where-we-stand),
> [§11](#11-decisions-of-2026-10-14), [§12](#12-deploy); test links per scenario:
> [traffic-signs-workdoc/Test-Scenarios.md](traffic-signs-workdoc/Test-Scenarios.md).
> §4 and §8–§10 are the plan of 2026-10-12. Where they differ from §2 and §11 (zone entrance points, side
> tables, three To-Dos), §2 and §11 are current.

## 1. Product idea

Today TILDA knows traffic signs in two unrelated ways: as a tag on bike lanes and roads (used for the
category and for the line style "Beschilderung"), and as a hidden debug layer of sign nodes. Nobody sees
where a sign actually stands.

Goal: **one point per real-world sign, with a reliable facing direction, drawn on the map as the sign itself.**

1. **Map.** When the traffic-sign layer is on, each sign position shows an upright white card with the
   signs stacked vertically (main sign on top, Zusatzzeichen below), a small arrow for the facing
   direction, and a tail pointing at the exact position. Signs that OSM only has as a tag on the way are
   placed as derived points, so the map is complete either way.
2. **Zones.** Tempo-30 zones, bicycle zones, parking zones and similar are drawn as an area; a zone
   sign on a way is not repeated as a point, the area shows the zone. The area makes two things visible: how
   far a zone reaches, and where it has a hole because a single street inside it lacks the zone tag.
3. **Mapper hints.** Where sign nodes and way tags contradict each other, where a sign cannot be assigned
   to a road, or where only one direction of a two-way road is signed, the affected road or bike lane
   gets a To-Do hint in the existing hint system.
4. **Nothing is dropped silently.** Every point the pipeline discards lands in an `_`-prefixed side
   table and in a report, so the rules can be checked on real cases.

Audience: radinfra users first (the layer ships default-off), then mappers through the To-Do hints.

Not part of this work: the iD traffic-sign field (`osm-traffic-sign-tools-id-field`, `iD-traffic-sign-field`),
the Mapillary completeness idea (`vizsim/mapillary_coverage_analysis`, "how likely is bike
infrastructure fully mapped"), and the Mapillary static layers of issue #376.

## 2. Where we stand

### Before this branch, on develop

- Inspector parses and draws signs through `@osm-traffic-signs/converter` (lazy SVGs):
  `SidebarInspector/TagsTable/utils/trafficSignFromTag.ts`, `TagsTableRowCompositTrafficSign.tsx`.
- Processing topic `trafficSigns` runs nightly and writes `public."trafficSigns"` (point per sign node,
  `id = node/<id>/<1|2>`, everything in `tags` jsonb) and `trafficSigns_errors`.
- Tile source `atlas_trafficSigns` (numeric source id 20), export `trafficSigns`, topic docs, taginfo file.
- Line style "Beschilderung" on `atlas_bikelanes` (category `radinfra_trafficSigns`) — stays as is.

### Built on this branch

- Defects of the old topic fixed, Lua specs for the topic.
- Staging tables, road segments from intersection to intersection, direction for signs on and beside the road.
- Derived points from way tags (not for zone signs), precedence of real sign nodes.
- One row per position with `columns` (one column per facing direction).
- Zone areas and gaps as weekend topic `trafficSignZones`, blocks built per federal state,
  assumed speed zones (`zone_source = maxspeed`).
- One hint (`trafficsign_conflict_node_vs_way`, hint-only). Signs without a road and node-vs-way contradictions are rows in `trafficSigns_errors` (`SIGN_WITHOUT_ROAD`, `SIGN_CONFLICT`); the summary numbers are `NOTICE` lines in the processing log, as in parking.
- App: sign cards, style "Schilder und Zonen", Inspector for areas, derived points and both directions
  of a position; converter 0.7.1.
- Pipeline: a topic without a Lua file runs its SQL only.
- Reviews of 2026-11-28 and 2026-12-04 fixed: card images through `setMissingStyleImageResolver`,
  sanitized `zone:parking`, plain decimal `direction` only, a sign node on the joint of two ways belongs to
  the way that continues in its direction.

### Measured on the develop db (Berlin + Brandenburg, 2026-12-04)

| What                                                        | Result                                                                                  |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Topic `trafficSigns`                                        | 16 s (osm2pgsql 11 s)                                                                   |
| Topic `trafficSignZones`                                    | 43 s                                                                                    |
| Sign rows                                                   | 11,615 on the road, 2,941 beside it, 3,923 derived from ways                            |
| Derived points replaced by a sign node                      | 187 (same sign), 46 conflicts                                                           |
| `trafficSigns_errors`                                       | 97 `SIGN_WITHOUT_ROAD`, 46 `SIGN_CONFLICT`                                              |
| Hint `trafficsign_conflict_node_vs_way` (main sign differs) | 6 ways                                                                                  |
| Zone areas                                                  | 3,940 tagged speed, 5,727 assumed speed, 2,293 living street, 302 pedestrian, 9 parking |
| Gaps                                                        | 1,467 speed, 615 living street, 23 pedestrian                                           |

The joint fix moved 4 of 50 conflicts (all `274-30` vs `274-50` at a way joint) to "same sign"; 2 conflicts
that the sign really has appeared.

### Still open

- Signs that OSM only has as a tag on a path or service way (`highway=cycleway` + `traffic_sign=DE:240`)
  get no derived point; only road-class ways do.
- Two nodes of a way on the same location shift the vertex index of the rest of the way (rare).
- `trafficSigns` holds intermediate rows while its SQL runs and is empty between `DELETE` and `INSERT`.
- The direction arrow is drawn into the card, so it does not turn with a rotated map (3D).
- Look of long columns and low zooms; a real Germany run of the zone topic.
- Paused 2026-12-05: a notice when the tagged `direction` of a pole (the direction it looks) is more than 45°
  off the axis of its assigned road (86 signs in Berlin + Brandenburg). Keep the OSM value, set e.g.
  `direction_fits_road=no` in `15_node_direction.sql`, show a notice like `NoticeTransformedGeometry`.
  Example: node/8319956399 (`DE:250,1020-30`, `direction=220`, road at 305°/125°).
- The catalogue of `@osm-traffic-signs/converter` has no parking tags for `283`/`286` yet, so Halteverbot
  poles pick their road by direction and distance only. Named values (`city_limit`, `street_name_sign`, …)
  should become their own kind in the package.
- Road width for grouping a pole with a sign node: switch `road_width` to `derive_width_with_fallback` once
  the CQI branch lands.
- Zone step: 1:55 min instead of 43 s for Berlin + Brandenburg since the split of partial blocks; Germany
  timing not measured.

Numbers, review findings and what is not verified: [traffic-signs-workdoc/Overnight-Report.md](traffic-signs-workdoc/Overnight-Report.md).

### Defects in today's topic (fix first, WP0)

| #   | Where                                                                   | Problem                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `trafficSigns.sql:4`                                                    | Azimuths are averaged arithmetically; 350° and 10° give 180°.                                                                                                                                                                                                     |
| 2   | `ways.lua:25`                                                           | `pairs(object.nodes)` where order matters.                                                                                                                                                                                                                        |
| 3   | `nodes.lua:36-45`                                                       | A sign without any direction tag never gets a direction from its way.                                                                                                                                                                                             |
| 4   | `nodes.lua:39-41`                                                       | `direction_source = 'tag_cardinal'` is set even when the lookup found nothing.                                                                                                                                                                                    |
| 5   | `nodes.lua:33`                                                          | `direction` is overwritten by `traffic_sign:direction` and leaks into `osm_direction`.                                                                                                                                                                            |
| 6   | `nodes.lua:48`                                                          | Tag-based direction is given to both the forward and the backward row without the 180° turn.                                                                                                                                                                      |
| 7   | `trafficSigns.sql:33-38`                                                | Backward rows get a negated `osm_id`; this reaches exports.                                                                                                                                                                                                       |
| 8   | `trafficSigns.sql:41-44` vs `topic-docs/trafficSigns/trafficSigns.yaml` | `offset` is removed but documented; `way_orientation` is produced but not documented.                                                                                                                                                                             |
| 9   | `trafficSigns_errors.lua`                                               | The errors table can never receive a row, and it is missing from the diffing ignore list.                                                                                                                                                                         |
| 10  | `helper/cardinal_direction_to_degree.lua`                               | Lowercase compass abbreviations (`ne`, `sw`) are not mapped.                                                                                                                                                                                                      |
| 11  | `subcat_signs.const.ts:25-47`                                           | Commented-out legend copied from bicycle parking; debug-only style.                                                                                                                                                                                               |
| 12  | topic folder                                                            | No busted spec covers the topic's own Lua or SQL.                                                                                                                                                                                                                 |
| 13  | `roads_bikelanes/maxspeed/maxspeed_from_zone.lua`                       | `zone:maxspeed` and `source:maxspeed` are matched against their own lists but the speed is then read from the `maxspeed:type` list, so `zone:maxspeed=DE:30` and `source:maxspeed=DE:zone:30` yield no speed. Not part of this branch; fix separately on develop. |

The orientation step silently depends on highway ways that other topics put into the nightly filter
(`filter-expressions-nightly.txt:18`, `:47`). The new work makes this dependency explicit (WP1).

## 3. Reference projects

| Project                                                                                                 | Verdict                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [SupaplexOSM/traffic_sign_processing](https://github.com/SupaplexOSM/traffic_sign_processing) (GPL-3.0) | Source of the rules (which points to derive, beside-node direction, dedupe), not of the SQL. Its spatial splitting (buffers around intersections) is replaced by our node graph, which is exact and far cheaper. Credit it in `processing/README`. |
| `@osm-traffic-signs/converter` (osmberlin/osm-traffic-sign-tool)                                        | In use. Single source for tag → sign id → SVG, also for the map renderer.                                                                                                                                                                          |
| vzk-bw `CustomSignSupportsLayer` / `generateSignSupportImage`                                           | Take the pattern: canvas composition, `hasImage` guard, preloaded fallback glyphs, circle below icon zoom. Avoid its listener leak, missing in-flight dedupe, `icon-rotate` on the whole marker.                                                   |
| `@americana/maplibre-shield-generator`                                                                  | Not used. Built for route shields; only the `styleimagemissing` idea carries over.                                                                                                                                                                 |

Constants kept from Supaplex: nearest road 20 m and nearest way 10 m for beside-nodes, dedupe 8 m +
same main sign + ±45°. The intersection buffer and the minimum segment length are not needed any more.

## 4. Target data model

### Sources

| Code  | What                                                 | Direction                                       | Handling                                                                    |
| ----- | ---------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------- |
| **A** | Node beside the road                                 | rarely tagged                                   | nearest road ≤ 20 m → bearing to road − 90°; nearest way ≤ 10 m as fallback |
| **B** | Node on the road (highway vertex)                    | `:forward` / `:backward`, else travel direction | azimuth of the line at the node, +180 for forward or unset, +0 for backward |
| **C** | Tag on the way (`traffic_sign[:forward\|:backward]`) | from slot and `oneway`                          | normalised into slots, then points derived (C′)                             |
| **Z** | Zone sign on a network of ways                       | inbound at the entrance                         | one point per entrance                                                      |

A/B is decided exactly, not by distance: `_trafficSigns_node_way_membership` records for every sign
node which highways it is a vertex of (osm2pgsql is 2.3.0, `processing.Dockerfile:37`).

### Way tags → direction slots

| base | `:forward` | `:backward` | forward slot           | backward slot     | note                                             |
| :--: | :--------: | :---------: | ---------------------- | ----------------- | ------------------------------------------------ |
|  X   |     –      |      –      | X (unless `oneway=-1`) | X (unless oneway) | base fills the travel direction; both on two-way |
|  –   |     F      |      –      | F                      | unknown           |                                                  |
|  –   |     –      |      B      | unknown                | B                 |                                                  |
|  –   |     F      |      B      | F                      | B                 |                                                  |
|  X   |     F      |      B      | F                      | B                 | X ≠ F → `malformed_traffic_sign`                 |
|  X   |     F      |      –      | F                      | unknown           | base duplicates forward                          |
|  X   |     –      |      B      | X                      | B                 | `:backward` overrides backward                   |

One helper holds this rule; conflict and gap detection both use it. Comparison is exact equality of
the sanitized string in the same slot (review decision of 2026-06-13).

### Precedence

Per (parent way, slot): **B > A > C′ > Z**. A derived point within 8 m of a node with the same main
sign and Δdirection ≤ 45° is redundant; with a different sign in the same slot it is a contradiction.
Either way the derived point moves to `_trafficSigns_derived_suppressed` and the node stays.

| #   | A            | B   | C       | In `trafficSigns`                    | Side table        | To-Do      |
| --- | ------------ | --- | ------- | ------------------------------------ | ----------------- | ---------- |
| S1  | –            | –   | ✓       | C′ (start + after each intersection) | –                 | gap check  |
| S2  | –            | ✓   | agrees  | B                                    | C′ suppressed     | –          |
| S3  | –            | ✓   | differs | B                                    | C′ suppressed     | conflict   |
| S4  | –            | ✓   | –       | B                                    | –                 | gap check  |
| S5a | ✓            | –   | –       | A                                    | –                 | gap check  |
| S5b | ✓            | –   | agrees  | A                                    | C′ suppressed     | gap check  |
| S5c | ✓            | –   | differs | A                                    | C′ suppressed     | conflict   |
| S6  | unassignable | –   | –       | none                                 | A → `_unassigned` | unassigned |
| S7  | unassignable | –   | ✓       | C′                                   | A → `_unassigned` | none       |

### Tables

| Table                               | Kind                      | Content                                                                                                                                             |
| ----------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trafficSigns`                      | public, points            | one row per real sign; new tags `sign_source` (`node_on`, `node_beside`, `way_derived`, `zone`), `direction_source` extended                        |
| `trafficSignZones`                  | public, polygons, **new** | one area per connected zone network (`kind=zone`) and one per hole inside it (`kind=gap`); `zone_class`, `zone_value`, `traffic_sign`, member count |
| `_trafficSigns_segments`            | staging                   | road network split from intersection to intersection, with zone membership per segment                                                              |
| `_trafficSigns_node_way_membership` | staging                   | sign node → way + vertex index                                                                                                                      |
| `_trafficSigns_way_coverage`        | staging                   | (way, slot, sign, source) — drives the To-Do checks                                                                                                 |
| `_trafficSigns_derived_suppressed`  | verification              | derived points beaten by a node                                                                                                                     |
| `_trafficSigns_unassigned`          | verification              | beside-nodes without a parent                                                                                                                       |
| `_trafficSigns_conflicts`           | verification              | node vs way disagreements                                                                                                                           |
| `_trafficSigns_report`              | verification              | counts per source, side table and To-Do; sample osm.org links                                                                                       |

Contract for derived rows (fixed here so app and processing can be built in parallel):
Ids: sign node `node/<osm_id>`; point from a way tag `way/<way_id>/<node_id>/<slot>`; zone area `area/<zone key>/<x>_<y>`; gap
`gap/<zone key>/<x>_<y>`. Every derived point names its OSM way; areas and gaps are no OSM objects.
Rows carry `traffic_sign`, `direction` (0–359), `direction_source`, `sign_source`, `columns`; the
column `slot` (`forward` | `backward`) says which direction a row belongs to. Which signs are zone signs
is decided once, in `helper/zone_signs.lua`.

### Zones

**Segments from the node graph.** Roads are cut from intersection to intersection without any
spatial operation, the way `parking/11_create_edges.sql` does it for the parking roads (its steps
2–4): osm2pgsql writes one row per (way, node), a node shared by three or more road legs is an
intersection, and consecutive cuts on a way are one segment. develop has this only for parking roads
inside the parking bboxes; `routing` holds one row per OSM way and is not split.

Staging written by the topic's Lua (prototype in `highways.lua`):

- `_trafficSigns_highways`: every road-class way, plus service ways and paths that carry a sign.
  Columns are already normalised in Lua: `oneway`, the two sign slots, the zone signals.
- `_trafficSigns_node_way`: all nodes of road-class ways, only the end nodes of the others.

Only road-class ways form the network. Driveways and footway crossings therefore do not count as
intersections, which keeps derived signs and zone gaps free of noise.

**Zone membership per segment**, decided in Lua (`helper/zone_signals.lua`) from every normalised
signal. A segment can be in several zones; areas of different classes overlap.

| Class                                | Signals                                                         |
| ------------------------------------ | --------------------------------------------------------------- |
| `speed:30` / `speed:20` / `speed:10` | `maxspeed:type`, `zone:maxspeed`, `source:maxspeed`, sign 274.1 |
| `bicycle`                            | `source:maxspeed=DE:bicycle_zone`, sign 244.3                   |
| `living`                             | `highway=living_street`, sign 325.1                             |
| `pedestrian`                         | `highway=pedestrian`, sign 242.1                                |
| `parking:<value>`                    | `zone:parking`, signs 290.1 / 314.1                             |

In Berlin 88 % of all signed road ways carry a zone sign (21,071 × `DE:274.1` alone). Zone signs are
therefore never repeated per intersection; they only produce entrance points.

**Derived points, simplified rule** (prototype `sql/20_derived_points.sql`). A point is placed 8 m
into a segment, facing the traffic that enters it:

- way sign that is not a zone sign: where the sign starts (the road leading into the node does not
  carry it) and after every intersection;
- zone: at every segment end where a road without that zone meets, if traffic may enter there.

**Areas from the blocks of the road network** (prototype `sql/30_zone_areas.sql`).

1. Build the blocks: `ST_Polygonize` over all road segments gives every face between roads, in one
   pass for the whole data set.
2. A block belongs to a zone when at least half of its border is zone street.
3. Every zone street also gets a 15 m band, so dead ends and streets along open land are covered.
4. Merge touching parts of the same zone → `kind=zone`. No minimum size: a tiny zone shows where
   the tagging is broken.
5. Cut out every road that is not part of the zone as a 32 m wide corridor. A street inside a zone
   that lacks the zone tag becomes a visible gap, and a main road becomes the zone's border.
6. Shrink and grow by 6 m to drop slivers and round the corners.
7. A residential-type segment without the zone whose both ends touch the same zone → `kind=gap`.

Three variants were built and compared on the same Berlin section
(images in `docs/traffic-signs-workdoc/`):

| Variant                                      | Look                                          | Brandenburg + Berlin | Points in the result |
| -------------------------------------------- | --------------------------------------------- | -------------------- | -------------------- |
| Voronoi cells per segment                    | kite and slot shapes, ragged edges            | 62 s, 2.76 GB        | 1.19 million         |
| Expand and reduce (buffer out 70 m, in 55 m) | smooth, but round holes in every larger block | 15 s, 1.2 GB         | 250,000              |
| **Blocks + street band (chosen)**            | follows the streets, full blocks, clear gaps  | 17 s, 1.75 GB        | 200,000              |

**What the areas reveal about the data.** In Berlin 51,421 residential-type ways have `maxspeed=30`,
but only about 32,000 carry any zone signal. Whole neighbourhoods are tagged with the speed only, so
their zones do not appear. This is tagging to be completed, and the areas make it visible; whether we
also show a weaker class "probably a zone" is **(open)**.

**Assumed speed zones.** A residential-type street with `maxspeed` 30, 20 or 10 and no zone signal
is in an assumed zone (`zone_source = maxspeed`, own areas, drawn paler and dashed). In Berlin that
is 23,900 ways; 72 % of their segments are in networks that touch a tagged zone. Tagged areas stay
exact, and such a street inside a tagged zone still shows as a gap. Assumed zones get no entrance
points.

**Schedule.** Sign points run nightly. Zone areas run in the weekend process as their own topic
`trafficSignZones`, reading the segments the nightly topic leaves behind.

### To-Do checks

Spatial, so they run in SQL after extraction and write into the existing sink (`todos_lines` plus the
`todos` property on `roads` / `bikelanes`); topic order already runs `roads_bikelanes` before
`trafficSigns`.

| Id                                 | Prio                         | Fires when                                                                          |
| ---------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| `trafficsign_conflict_node_vs_way` | 1                            | node and way disagree in the same slot (S3, S5c)                                    |
| `trafficsign_node_unassigned`      | 2                            | beside-node has no road within 20 m / way within 10 m and no way tag covers it (S6) |
| `trafficsign_direction_gap`        | 2 (explicit `oneway=no`) / 3 | two-way road with only one slot signed across all sources                           |

## 5. Measurements

Own Docker stack of this worktree (port slot 1), Mac with 10 cores, database container limited to
4 GB. Prototype code, single-threaded SQL.

| Step                                  | Berlin (107,000 road ways) | Brandenburg + Berlin (234,000 road ways) |
| ------------------------------------- | -------------------------- | ---------------------------------------- |
| Lua staging (whole topic)             | 7 s                        | 10 s                                     |
| Segments                              | 0.9 s → 128,000            | 2 s → 300,000                            |
| Derived way points and zone entrances | 0.6 s → 2,800 + 12,100     | 1 s → 4,700 + 24,700                     |
| Zone areas (blocks + street band)     | not timed separately       | 17 s → 3,837 areas `speed:30`, 317 km²   |
| Gap segments                          | 0.2 s → 1,122              | not counted                              |
| Staging tables on disk                | 80 MB                      | 194 MB                                   |
| Working tables on disk                | about 300 MB               | about 450 MB                             |
| Peak memory of the database           | 1.65 GB (Voronoi variant)  | 1.75 GB of 4 GB                          |

What the iterations showed:

- Storing every highway with every node cost 334 MB for Berlin. Keeping only roads plus signed
  ways brought it to 80 MB with the same result.
- Zone areas went through three variants (see the table under Zones). The chosen one is both the
  best looking and, with the expand-and-reduce one, the fastest. Building the blocks takes 2 s.
- The later runs were measured while other sessions used the machine (load 6–11 on 10 cores), so
  the times are upper bounds.

Extrapolation to Germany (4.14 million road ways, 17.7 × the Brandenburg extract; not measured):
Lua about 3 minutes, segments and points under 2 minutes, zone areas about 5 minutes on one core,
staging about 3.5–5 GB. No tiling is planned. The one step whose memory use for Germany is unknown is
the single `ST_Polygonize` over all road segments; if it does not fit on the server, it is run per
federal state from the `boundaries` table instead.

Free disk on the Mac went from 44 GB to 36 GB during the session; about 3 GB of that is this stack, the rest other sessions. A Germany-wide test does not fit on
this machine next to the other stacks; it belongs on staging.

**Growing the parking edges to the whole data set.** The graph part of `11_create_edges.sql` is what
the prototype reuses, and it scales without trouble. Its parking part (kerbs, capacity allocation)
is tied to the parking topic and its bboxes. Proposal: the node table and the cut-into-segments SQL
become one shared building block that both topics read with their own network filter. Moving
parking onto it is a follow-up, not part of this run.

## 6. Map rendering

The look is derived from the Verkehrszeichenkataster Baden-Württemberg
(`FMC/vzk-bw-workspace/frontend`: `SignSupportsLayer.tsx`, `generateSignSupportImage.ts`) and fixed by
the mockup of 2026-06-05.

**Grouping: one card per position, one column per facing direction.** vzk-bw draws a sign support
as columns, one per group of signs that face the same way, each with its own direction arrow under
it. The mockup shows exactly this: a card with two columns of two signs and two arrows. For OSM:

- position = one sign node, or one derived point;
- column = one facing direction at that position. A node with `traffic_sign:forward` and
  `:backward` becomes one card with two columns, not two icons on top of each other as today;
- inside a column the signs are stacked in tag order, main sign on top, Zusatzzeichen below.

So processing emits one feature per position with a `columns` value (ordered list of direction and
sign string), and that value is the image id (confirmed 2026-10-12).

**Card**, values from vzk-bw as the starting point:

| Element         | Value                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| Sign            | longer side 100 px, centred in a 100 px wide column, no gap between stacked signs                                   |
| Card            | white at 70 % opacity, corner radius 10, padding 10, no outline                                                     |
| Direction arrow | 40 px, white disc with light grey ring and dark grey arrow, last row of its column, rotated to the facing direction |
| Tail            | triangle 40 × 20 px at the bottom centre, pointing at the position                                                  |
| Direction steps | rounded to 15°, which also bounds the number of generated images                                                    |
| Symbol layer    | from zoom 15, `icon-anchor: bottom`, size 0.1 at zoom 15 to 0.5 at zoom 17, overlap allowed                         |
| Dot layer       | zoom 13–15, radius 2–4 px                                                                                           |

The card stays upright; only the arrow turns.

**Our additions to vzk-bw**

- Three fallback shapes instead of vzk-bw's single placeholder: unknown main sign = gray circle with
  `?`; unknown Zusatzzeichen = gray wide rounded rectangle; free text = white wide rounded
  rectangle, black outline, `...`.
- Signs come from `@osm-traffic-signs/converter`, loaded when the layer is first switched on.
- Handler registered in an effect with cleanup, in-flight promises deduplicated, cache size capped
  (vzk-bw leaks the listener and has neither).
- Canvas drawn at device pixel ratio (vzk-bw draws at 1×).

### What the converter package should gain

Items 1 and 2 below are done in 0.7.1 (2026-10-17); the rest is still open.

Checked against 0.6.0 (installed) and 0.7.0 (source checkout; parser output identical for 80 test
values). Lazy per-sign SVG loading, caching, redirects for the common Berlin values and the split on
`,` / `;` are fine as they are. Worth changing, in this order:

| #   | Change in the package                                                          | Why we need it                                                                          | Size     | Without it                             |
| --- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | -------- | -------------------------------------- |
| 1   | Aspect ratio per sign in the metadata                                          | 138 of 285 DE signs are not square; the card must be laid out before the images arrive  | S        | square cell, sign fitted inside        |
| 2   | One icon key that always resolves                                              | `274.1[20]`, `274.1[40]` find no icon through the string form of `loadTrafficSignSvg`   | S        | pass the parsed sign object (0.7.0)    |
| 3   | Zone role as data (`start` / `end`, zone kind)                                 | the name only says "Zone" for 12 ids and misses 242.1 and 325.1                         | M        | hand list in `zone_signals.lua`        |
| 4   | Catalogue as JSON (`dist/data/DE.json`)                                        | lets a build step generate the Lua tables; the data already serialises cleanly (196 KB) | M        | own export script in TILDA             |
| 5   | Missing signs and aliases: 290.1 / 290.2, `314.1` → `314-1`, `314.2` → `314-2` | parking zones are not recognised at all                                                 | S + data | alias map on our side                  |
| 6   | Named values (`city_limit`, `maxspeed`, `none`, `yes`) as their own kind       | today they look like unknown signs                                                      | S        | check `namedTrafficSignValues`         |
| 7   | Parser entry for one country                                                   | the parser pulls all nine catalogues: 84 KB gzipped, DE alone would be 18 KB            | M        | accept; the Inspector loads it already |
| 8   | `recognized` next to `recodgnizedSign`, README in sync with the exports        | typo in the public type                                                                 | S        | adapter hides it                       |

Items 1 and 2 belong before WP6, item 3 and 4 before WP3 lands for good. Updating to 0.7.0 is part
of WP6 (its Italy catalogue grows the parser to 105 KB gzipped).

**Not decided yet**

- Highlight of the selected sign (vzk-bw has none; a red dot marks selected ones there).
- Many signs in one column: no limit in vzk-bw; ours needs a cut-off with a "+n" row.
- Derived points versus real nodes: same card, or a lighter card for derived ones.
- Low zoom: dots only (as vzk-bw from zoom 13), or count bubbles per area as vzk-bw does below 13.

- Zone layer: translucent fill under the icons, colour per class; gaps in a warning colour with an
  outline. No new tile source: `atlas_trafficSigns` gets `tileTables: ['trafficSigns', 'trafficSignZones']`,
  which the tile URL joins with a comma, as `atlas_boundaries`, `atlas_barriers` and
  `atlas_bicycleParking` do today. One source, two source layers.
- The sign subcategory offers the styles "Schilder" and "Schilder und Zonen" **(open)**. The zone fill
  can be reused by other subcategories that load the same source.
- The converter is imported only in the generator module, loaded when the layer is first switched on.

## 7. How this fits the modes system

A mode (`modes/`, routes `/hinweise`, `/qa`, `/prueflisten`, `/summieren`, `/messen`) is a route with
its own panel, URL key and map layers. The category layer picker is independent of modes: its layers
render in every mode and are clickable in all but Summieren and Messen.

Traffic signs are **data layers, not a workflow**, so they do **not** become a mode (decided):

| Part                      | Where it lives                                                                                      | Mode impact                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Sign icons and zone areas | category layer in the picker (`radinfra_trafficSigns`, replacing the debug subcategory `signs`)     | none; no new route, no new search key                                                         |
| Selection                 | `f` param; source id 20 covers signs and zone areas, since both are layers of one source            | none                                                                                          |
| Inspector                 | existing sign row; new: `sign_source`, and for derived points a link to the way                     | none                                                                                          |
| To-Do hints               | `todos_lines` → Inspector hint and campaign layer (`subcat_radinfra_campaigns`)                     | none; QA mode compares totals per cell against a reference and is not the sink for line hints |
| Summieren                 | not in this run; possible later: a "Verkehrszeichen" count dataset in `calculatorDatasets.const.ts` | follow-up                                                                                     |
| Prüflisten                | possible later: review conflicts as list entries                                                    | follow-up                                                                                     |
| Street imagery            | sign rows keep `mapillary`; the Inspector link into the viewer works unchanged                      | none                                                                                          |

Consequence: no change to `useCurrentMode`, `modeIdentity`, `availableModes`, `regionSearchSchema`
or `docs/Permissions.md`.

## 8. Work packages

| WP               | Content                                                                                                                                                                                              | Main files                                                                                                  | Depends on          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------- |
| **0 Baseline**   | Fix defects 1–12; busted specs for split, cardinal, result tags, slot helper; reference run for the diff                                                                                             | `processing/topics/trafficSigns/**`, `diffing/diffing.ts`                                                   | –                   |
| **1 Staging**    | Finish the prototype: highway and node tables, slot and zone helpers with busted specs, segments, node direction for A and B, coverage table. `trafficSigns` rows unchanged except better directions | `highways.lua`, `helper/sign_slots.lua`, `helper/zone_signals.lua`, `sql/10_segments.sql`                   | 0                   |
| **2 Derivation** | Way points, merge and precedence, side tables, `sign_source`, new id scheme, one feature per position with `columns`                                                                                 | `sql/20_derived_points.sql`, `sql/40_merge_precedence.sql`                                                  | 1                   |
| **3 Zones**      | Entrance points; weekend topic `trafficSignZones` with block-based areas and gaps                                                                                                                    | `sql/20_derived_points.sql`, `sql/30_zone_areas.sql`                                                        | 2                   |
| **4 To-Dos**     | Three checks into `todos_lines` and `todos`; ids in the todo catalogs; regenerate `todoId.generated.const.ts`. Hint layer only: no campaign files, no MapRoulette                                    | `sql/50_trafficsign_todos.sql`, `bikelane_todo_categories.lua`, `road_todo_categories.lua`                  | 2                   |
| **5 Report**     | `_trafficSigns_report` in the afterthoughts step                                                                                                                                                     | `processing/steps/afterthoughts/`, `constants/afterthoughts.const.ts`                                       | 2–4                 |
| **6 App: icons** | Generator, `styleimagemissing` hook, symbol layer, fallbacks, legend, category wiring, removal of the debug subcategory, Inspector `sign_source`                                                     | `mapData/trafficSigns/` (new), `subcat_signs.const.ts`, `categoriesRadinfra.const.ts`, `RegionMap.tsx`      | contract in §4 only |
| **7 App: zones** | `TableId`, `interactivityConfiguration` (styling keys `kind`, `zone_class`), second table on the existing source, export config, fill and gap layers, legend, Inspector for an area                  | `tables.const.ts`, `sources.const.ts`, `interacitvityConfiguartion.ts`, style group of the sign subcategory | 3 (contract)        |
| **8 Docs**       | `topic-docs/trafficSigns/*.yaml` + regenerate, taginfo, `processing/CHANGELOG.md`, `docs/user-changelog.md`, Supaplex attribution; this workdoc shrinks to a lasting `docs/Traffic-Signs.md`         | –                                                                                                           | all                 |

## 9. The orchestration run

One run in this worktree, one branch, one PR. Two lanes work on disjoint files; the contract in §4
is what lets them run at the same time.

```
Lane P (processing, sequential):  WP0 → WP1 → WP2 → WP3 ─┐→ WP4 → WP5
Lane A (app, parallel to P):      WP6 ──────────────→ WP7 ┘
Then:                             WP8 → verification → review → finish-work
```

Pre-flight (before any agent starts)

1. `df -h`; a bbox run needs free disk, and Docker stops when it runs out.
2. Local stack: done. This worktree has its own stack `wt_tilda_geo_traffic_signs` on port slot 1
   (db 5433, tiles 3001, Vite 5174). Processing runs against it. The app tables are not seeded yet:
   `bun run seed` stops at Prisma's guard for `migrate reset`, which needs explicit consent
   **(open, decision 1)**. Processing does not need the seed; browser checks in WP6/7 do.
3. Reference run: `--topics boundaries,roads_bikelanes,trafficSigns` on a Berlin bbox with the
   pseudo-tag CSVs pinned (`test-processing-diff` skill). This is the "before" for every later gate.

Gates

| After | Must hold                                                                                                                                                                                                                                            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WP0   | `bun run test` in `processing/` green; diff shows only the intended direction fixes                                                                                                                                                                  |
| WP1   | row count of `trafficSigns` unchanged; share of rows with a direction goes up; no row loses one                                                                                                                                                      |
| WP2   | every dropped point is in a side table; `count(trafficSigns) + count(suppressed)` adds up; 20 sampled cases checked by an independent agent against osm.org                                                                                          |
| WP3   | zone points only at entrances (sample check); areas valid and non-overlapping within a class; three known Berlin zones match their real extent; a street with its zone tag removed in a fixture shows up as `kind=gap`; runtime of the step recorded |
| WP4   | each To-Do id has at least one hand-verified true case in the bbox; `todos_lines` cleanup step still passes                                                                                                                                          |
| WP6/7 | in the browser: known sign, stack, each fallback class, with and without direction, zone fill; no `styleimagemissing` warnings left; mode switch does not remount the canvas                                                                         |
| End   | `bun run check` green, `smoke/region-modes.spec.ts` green, timing of the topic on a full-Germany run recorded and acceptable, `/code-review` on the full diff                                                                                        |

Model use: Haiku for inventories, test scaffolding, docs regeneration and the sample checks; the
larger model for the SQL port (WP1–4) and the canvas generator (WP6). The agent that checks a gate is
never the agent that wrote the code.

Risks to mergeability

- **Row model of a public table changes** (new ids, derived rows, no more negated `osm_id`). Exports
  and deeplinks with old ids break; needs a line in both changelogs.
- **Runtime.** Measured and small. Open is only the memory of the block step for all of Germany
  (see Measurements); the end gate records the real timing on staging.
- **Zone areas depend on tagging quality.** Many small "zones" of one or two streets and many gaps
  are to be expected where `zone:maxspeed` is mapped patchily. A minimum network size for an area is
  set after looking at the first bbox result.
- **Mixed geometry in one source.** Points and polygons share the source's zoom range and Inspector
  settings; checked in WP7 against `atlas_bicycleParking`, which already mixes both.
- **Cross-topic writes.** WP4 writes into tables owned by `roads_bikelanes`. If this turns out
  fragile, the fallback is `todos_lines` only (hint layer without the Inspector property).
- **New tile table needs an app deploy** before processing output is visible (functions are created
  at app start); the short gap after deploy is accepted.

## 10. Ideas to rethink or simplify

Not decided. Each one trades scope for speed, less noise or a clearer map.

Performance and simplicity

1. **Dedupe by identity instead of distance.** With the node graph we know exactly which segment and
   direction a sign node sits on. "Node beats derived point" can compare segment and direction and
   drop the 8 m / 45° spatial test for nodes on the road. Only beside-nodes still need distance.
2. **To-Dos only in `todos_lines`.** Skip the update of `roads` / `bikelanes` rows from another
   topic. The hint layer works; the Inspector reads the hint from the hint feature.
3. **Measure the direction-gap check before shipping it.** Way signs are rarely tagged per
   direction, so "only one direction signed" may fire on most two-way roads. Report first, To-Do
   only if the count is workable.
4. **Sign and zone metadata from the converter package** instead of hand-kept id lists in Lua
   (which signs are zone signs, which are Zusatzzeichen), generated into a Lua table at build time.
5. **One shared edge building block** for parking and traffic signs (node table + cut into segments).
6. **Keep only the segments** after the nightly topic; drop the node and highway staging tables.

Map and UX

7. **No icon for zone entrances when the zone area is shown.** In Berlin 12,100 of 14,900 derived
   points are zone entrances. The area border already says where the zone starts. Show an entrance
   icon only where a real sign node exists, or only at high zoom.
8. **Default filter by topic.** A quarter of the sign nodes are not signs we can draw
   (`city_limit` 552, `street_name_sign`, `yes`, `maxspeed`), and many are irrelevant for cycling
   (222, 224). Offer sign groups (cycling, speed, access, all) as styles and start with cycling.
9. **"Probably a zone".** Residential streets with `maxspeed=30` but no zone tag as a pale class, so
   the map shows the likely extent and what is missing in the tags.
10. **Lighter card for derived points**, so real sign nodes and assumed positions can be told apart.
11. **Zone area in the Inspector:** class, speed, number of streets, and the list of gap streets
    with an edit link each.
12. **Dots coloured by sign group below zoom 15**, cards only from 15: fewer generated images
    and a readable overview.

## 11. Decisions of 2026-10-14

1. The hint `trafficsign_conflict_node_vs_way` ships (131 cases in Germany, none in Berlin).
2. No zone entrance points; the zone areas show where a zone starts.
3. Summary numbers as log lines, per-object problems in `trafficSigns_errors`, no report table.
4. Converter package: 0.7.1 (2026-10-17) provides the SVG dimensions and an icon key that always
   resolves; both workarounds are removed. Bracket variants without a picture of their own (e.g.
   `274.1[40]`) show the package's generic "Tempo ??-Zone" sign.

Still open: cut-off for long columns (now 4 + "+n"), look of derived points, low zoom (dots from 13).

## 12. Deploy

The app and processing must land together, in this order on the same day:

1. Deploy.
2. Start a processing run by hand right after it, with the weekend topics included
   (`PROCESS_ONLY_TOPICS` unset on a Saturday, or the topics `trafficSigns,trafficSignZones`), so
   `trafficSigns`, the staging tables and `trafficSignZones` exist.
3. The post-processing hook registers the tile function `atlas_generalized_trafficsignzones`.
4. Restart the tiles container (martin) once: it publishes the functions it finds at start only. Until
   then the combined sign source `atlas_generalized_trafficsigns,atlas_generalized_trafficsignzones`
   answers 404, so neither signs nor zones show. Later runs need no restart.
