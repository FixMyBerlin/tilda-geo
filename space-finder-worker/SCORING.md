# MCE scoring

How the total score per hexagon is computed from the H3 hexagon grid.
Core code: [`scoring/scorer.py`](scoring/scorer.py)
(`run_flaechenfinder()`).

## Steps

1. **Generate the H3 grid** – the study area is covered with H3 hexagons at res. 13
   (`BASE_H3_RES`) (`h3.geo_to_cells`).
2. **Sub-scores per hexagon** (0–100, from distance to layers or attributes):
   - `score_radweg` – proximity to `public.bikelanes`
   - `score_zielorte` – proximity to the `targets` configured in the scenario
   - `score_oepnv` – proximity to public transport stops and bike sharing. Two groups: "ÖPNV" (max.
     over 5 types: subway entrance, tram, bus, station, station building) and "Bikesharing"
     (own type, same radius as bus stops). Their ratio is adjustable via
     `oepnv_category_shares` (sum 100 %, normalized to the maximum); they are combined as the
     sum weighted by these shares, capped at 100 (see
     `oepnv_category_factors`/`scorer.py`)
   - `score_bewohnerbedarf` – bonus near inhabited buildings: census residents are assigned to
     the nearest OSM building within 5 m and count with a 20 m ramp from its edge
3. **Bedarf** (`score_bedarf`, 0–100) – base value: weighted average of the demand
   criteria `score_radweg` and `score_oepnv` (`weights` in the `factorConfig`, see
   [`scoring/config.py`](scoring/config.py)). Per hexagon only sub-scores with a value
   count: a weighted criterion without data there drops out of the sum and of the
   weight sum. Plus its bonuses (Zielorte, Fußgängerzonen, Bewohnerbedarf) and penalty
   (Bestandsanlagen), then clipped to 0–100.
4. **Bebauung** (`score_bebauung`, ± points) – no base value: the signed sum of its
   bonuses/penalties (each up to `w × 100` points). 0 = neutral. NULL when none of its
   factors is weighted, and on a buildability exclusion (step 5).
   **Total:** `mce_gesamtscore = clamp(Bedarf + Bebauung + Eigene Daten, 0, 100)`
   (`total_score`). Missing parts count as 0; Bedarf is clipped before Bebauung is added,
   so a Bebauung penalty stays visible at high demand. Eigene Daten (bonus/penalty
   datasets, `score_eigendaten`) are a third summand, not part of either group.
   **Slope penalty** (`w_slope`, default 0.1 = up to 10 points, capped at 0.5) – `score_hangneigung`
   holds the signed penalty: 0 up to 2°, rising along `slope_score` to the full
   `w_slope × 100` points at 10° (40 % of it at 5°). No elevation data (tile not
   loadable, DGM1 nodata) → NULL, no penalty, no exclusion. Slope used to be a
   criterion, but 70–83 % of hexagons in Berlin/Munich are flat, so it acted as a
   near-constant floor that diluted demand.
   **Vegetation effect** – a continuous penalty/bonus (details:
   [`VEGETATION.md`](VEGETATION.md)).
   **Sealed ground bonus** (`w_versiegelung`, default 0) – a buildability modifier:
   `score_versiegelung = w_versiegelung × 100 × min(1, share / versiegelung_saettigung_pct)`,
   where `versiegelung_anteil_pct` is the sealed share of the hexagon area. The full bonus
   comes at 50 % sealed by default (a bike parking needs only part of a hexagon). Code: [`scoring/sealing.py`](scoring/sealing.py),
   input `public._sealing_surfaces` (processing topic `sealing`).
   - Counts: sealed `surface` (fully), `grass_paver` (half), and area types that are
     almost always paved (square, pedestrian area, ground-level parking incl. street-side,
     footway/cycleway lines, sidewalks tagged on roads (`sidewalk=both|left|right`, shifted
     next to the carriageway)
     without `surface`; lines buffered by `width` or a default per type).
   - Deducted: unsealed `surface`, open ground and green area tags (incl. cemeteries
     and allotments), and tree pits
     (1.5 m around a mapped tree). The aerial image is not used: over paving its
     green is almost always a tree crown, and the image quality differs by state.
   - An object's own `surface` wins; otherwise the smaller area wins.
     A footway without `surface` only counts as unpaved when it lies mostly (> 50 %) inside a
     green or unsealed area; a sidewalk tagged on a road is dropped when the same sidewalk is
     also mapped as its own way.
   - Not at ground level (bridge, tunnel, indoor, `location=underground|rooftop`, negative
     `layer`/`level`) does not count.
   - Carriageways count as sealed when "Fahrbahn ausschließen" is off and are
     deducted when it is on.
   - Stacks with Platz, Vegetation and Tempo 30. Only knows what is mapped in OSM.
   - If the table cannot be read: NULL plus a run data note, not 0 (see below).
5. **Hard exclusions** – regardless of the score, `mce_gesamtscore`
   is set to 0 if any of these applies. The first four are buildability exclusions and
   also set `score_bebauung` to NULL; Bedarf stays (demand exists where nothing can be built).
   - slope steeper than 10° (`zu_steil`; only with `w_slope > 0` and elevation data)
   - building overlap (`gebaeude`)
   - courtyard fully enclosed by buildings (`hinterhof`; only with "Hinterhöfe ausschließen", see `scoring/courtyards.py`)
   - carriageway overlap (`fahrbahn`; only with "Fahrbahnen ausschließen")
   - Eigene Daten exclusion (`eigendaten_ausschluss`, mode `exclude_inside`/`exclude_outside`)
6. **Classification** – `eignungsklasse` (`eignungsklasse()`): "ausgeschlossen" comes from
   the exclusion flags only, not from the score – a valid hexagon can score 0 (Bedarf +
   negative Bebauung). Otherwise binned from `mce_gesamtscore` (`_KLASSE_BINS`):

   | Score  | Class    |
   | ------ | -------- |
   | 0–40   | schlecht |
   | 40–60  | mittel   |
   | 60–80  | gut      |
   | 80–100 | sehr gut |

   The area search (`assign_clusters`) uses `min_score_threshold`, default 50 (before the
   slope penalty: 60; measured on a Munich test run, ≥ 50 new ≈ ≥ 60 old).

## Missing data

A run never aborts because input data is missing. If a PostGIS table cannot be read (the
query fails or the table is missing on this server), the loader returns an empty result
and adds a run data note (`SpaceFinderRun.dataNotes`, reason `abfrage_fehlgeschlagen` or
`tabelle_fehlt`); the factor then scores as if nothing were there. The same goes for the
ÖPNV/bikesharing distance step and the carriageway buffering (`berechnung_fehlgeschlagen`).
A query that runs and finds nothing adds no note. The app shows these notes as a warning
above the result. Rule and source keys: `PostgisLoader` in `scoring/postgis_loader.py`.

## Zoom aggregation (display)

For low zoom levels (z < 16) the fine res-13 hexagons are additionally
aggregated to H3 res. 11 (`AGG_H3_RES`) via `aggregate_hexagons()` – per
`h3.cell_to_parent` it picks the best 7 fine cells (`AGG_TOP_CELLS`, ≈ 300 m²) by
`mce_gesamtscore` and averages every score column over these same cells, so
total ≈ Bedarf + Bebauung + Eigene Daten also holds there; `eignungsklasse` is derived
again (excluded only when all fine cells are). A coarse cell
thus shows its best ~300 m²: a mean of all 49 cells would let excluded cells
hide good areas, the maximum would let one good fine cell color the whole coarse
cell. `cluster_area_m2` is the largest contiguous area
among the fine cells, so the minimum area filter also applies to coarse cells.
No re-scoring, no spatial joins. The zoom branch
(`z >= 16 → res 13, otherwise res 11`) must match the tile function
`space_finder.space_finder_hexagons` in [`sql/martin_functions.sql`](sql/martin_functions.sql).
The map loads both grids around the switch at z16: below it the fine cells
only draw outlines, so the tile function sends them as bare geometry.
