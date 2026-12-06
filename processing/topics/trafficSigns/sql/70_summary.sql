-- WHAT IT DOES:
-- Summary numbers of the topic as NOTICE lines, read them in the processing log. Runs before the staging
-- tables are dropped.
-- * Sign rows by `sign_source`.
-- * Derived way points: produced = surviving + covered + conflict.
-- * Sign nodes without a road within 20 m (error rows `SIGN_WITHOUT_ROAD`).
-- * Conflicts by kind, and the ways with a main-sign conflict (hint `trafficsign_conflict_node_vs_way`).
-- * Direction gap: two-way road ways with a sign on any slot, and how many of them have a sign on one slot only.
-- INPUT: "trafficSigns", "trafficSigns_errors", `_trafficSigns_derived_way`, `_trafficSigns_derived_suppressed`,
--   `_trafficSigns_conflicts`, `_trafficSigns_node_placement`, `_trafficSigns_highways`
-- OUTPUT: NOTICE lines only

DO $$
DECLARE
  r record;
  surviving bigint;
  covered bigint;
  conflicting bigint;
  no_road bigint;
  grouped_rows bigint;
  grouped_poles bigint;
  main_sign_conflicts bigint;
  supplement_conflicts bigint;
  hint_ways bigint;
  gap_ways bigint;
  gap_one_slot bigint;
BEGIN
  FOR r IN
    SELECT
      COALESCE(tags ->> 'sign_source', 'none') AS source,
      count(*) AS n
    FROM
      "trafficSigns"
    GROUP BY
      1
    ORDER BY
      1
  LOOP
    RAISE NOTICE 'trafficSigns: sign rows sign_source=%: %', r.source, r.n;
  END LOOP;

  SELECT
    count(*)
  INTO surviving
  FROM
    "_trafficSigns_derived_way";

  SELECT
    count(*) FILTER (WHERE reason = 'covered'),
    count(*) FILTER (WHERE reason = 'conflict')
  INTO covered, conflicting
  FROM
    "_trafficSigns_derived_suppressed";

  RAISE NOTICE 'trafficSigns: derived way points produced % = surviving % + covered % + conflict %', surviving + covered + conflicting, surviving, covered, conflicting;

  SELECT
    count(*)
  INTO no_road
  FROM
    "trafficSigns_errors"
  WHERE
    tags ->> '_error_type' = 'SIGN_WITHOUT_ROAD';

  RAISE NOTICE 'trafficSigns: sign nodes without a road within 20 m: %', no_road;

  SELECT
    count(*),
    count(DISTINCT pole_node_id)
  INTO grouped_rows, grouped_poles
  FROM
    "_trafficSigns_grouped";

  RAISE NOTICE 'trafficSigns: signs on the road repeated by a pole beside it: % rows, grouped into % poles', grouped_rows, grouped_poles;

  SELECT
    count(*) FILTER (WHERE kind = 'main_sign'),
    count(*) FILTER (WHERE kind = 'supplement'),
    count(DISTINCT way_id) FILTER (WHERE kind = 'main_sign')
  INTO main_sign_conflicts, supplement_conflicts, hint_ways
  FROM
    "_trafficSigns_conflicts";

  RAISE NOTICE 'trafficSigns: conflicts main_sign %, supplement %', main_sign_conflicts, supplement_conflicts;
  RAISE NOTICE 'trafficSigns: ways with a main-sign conflict (hint trafficsign_conflict_node_vs_way): %', hint_ways;

  SELECT
    count(*),
    count(*) FILTER (WHERE w.slots = 1)
  INTO gap_ways, gap_one_slot
  FROM (
    SELECT
      h.way_id,
      count(DISTINCT c.slot) AS slots
    FROM
      "_trafficSigns_highways" h
      JOIN (
        SELECT
          p.way_id,
          p.slot
        FROM
          "_trafficSigns_node_placement" p
        WHERE
          p.way_id IS NOT NULL
        UNION
        SELECT
          h2.way_id,
          'forward'
        FROM
          "_trafficSigns_highways" h2
        WHERE
          h2.sign_forward IS NOT NULL
          AND h2.sign_forward <> 'none'
        UNION
        SELECT
          h3.way_id,
          'backward'
        FROM
          "_trafficSigns_highways" h3
        WHERE
          h3.sign_backward IS NOT NULL
          AND h3.sign_backward <> 'none') c ON c.way_id = h.way_id
    WHERE
      h.class = 'road'
      AND h.oneway = 'no'
    GROUP BY
      h.way_id) w;

  RAISE NOTICE 'trafficSigns: two-way road ways with a sign: %, with a sign on one slot only: %, share: %', gap_ways, gap_one_slot, ROUND(100.0 * gap_one_slot / NULLIF(gap_ways, 0), 2);
END $$;
