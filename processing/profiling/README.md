# Processing profiling

Measures where the osm2pgsql Lua time of one topic goes, and proves that a speed change leaves the data unchanged. Runs on a throwaway Postgres on its own Docker network with an anonymous volume, all removed afterwards; the dev stack is not touched. It refuses to start with less than `PROFILE_MIN_FREE_GB` (default 30) free on the Mac.

## Where the nightly time goes

Read it from `public.meta` before optimizing: admin MCP `processing_runs_get` (per topic `luaMs` / `sqlMs`, afterthoughts) or `/admin/processing`. Production run 663 (2026-12-06, 87 min topics):

| Step                                                      | Time     |
| --------------------------------------------------------- | -------- |
| `roads_bikelanes` osm2pgsql (Lua)                         | 52.8 min |
| `roads_bikelanes` SQL                                     | 11.0 min |
| `parking` SQL                                             | 8.6 min  |
| afterthoughts (statistics, sidepath export, campaigns)    | 9.6 min  |
| each other topic (mostly osm2pgsql reading the PBF again) | 1–3 min  |

Compare runs of one server only: staging has about 1.43× less single-core speed than production (see branch `performance-regression`, `processing/docs/performance-regression-test-plan.md`).

## Lua profile of one topic

```bash
processing/profiling/profile-topic.sh roads_bikelanes ~/Development/_osm-pbfs/berlin-latest.osm.pbf callbacks /tmp/profile.txt
```

Modes (third argument):

- `callbacks`: CPU seconds and µs per call of each osm2pgsql callback (`process_way` …). Little overhead; use it for before/after numbers.
- `sample`: also attributes CPU time to Lua functions (`self` and `total` per function, sampled every `PROFILE_SAMPLE_EVERY` VM instructions). About 2.5× slower and it overweights pure-Lua loops against C calls; use it to find hot spots, not for timings. With LuaJIT it turns the JIT off, because compiled code runs no count hooks.
- `noop`: loads the topic but skips all callbacks. Shows the osm2pgsql floor (reading, node locations, writing) without our Lua.

The osm2pgsql log (stdout) has the wall time per stage (`Processed … ways in …`).

The pseudo-tag CSVs come from the Docker volume `tilda-profile-pseudotags`, a frozen copy, so a processing run on the dev stack cannot change them between two measurements. Create or refresh it from the dev stack:

```bash
docker volume create tilda-profile-pseudotags
docker run --rm -v tilda-geo_osmfiles:/src:ro -v tilda-profile-pseudotags:/data processing:latest \
  sh -c 'mkdir -p /data/pseudoTagsData && cp -p /src/pseudoTagsData/* /data/pseudoTagsData/'
```

The script builds `pseudo_tags.bin` from these CSVs before each run, like a normal processing run ([`pseudo_tags/README.md`](../topics/roads_bikelanes/pseudo_tags/README.md)). The volume itself is mounted read-only.

## Same data before and after

`PROFILE_FINGERPRINT=<file>` writes row count and an order-independent md5 over all rows (all columns, geometry included) of every table osm2pgsql wrote (`fingerprint.sql`). Run the old and the new code on the same PBF and compare:

```bash
git archive <base-commit> | tar -x -C /tmp/base && cp -R processing/profiling /tmp/base/processing/
PROFILE_FINGERPRINT=/tmp/base.fp /tmp/base/processing/profiling/profile-topic.sh roads_bikelanes <pbf>
PROFILE_FINGERPRINT=/tmp/new.fp processing/profiling/profile-topic.sh roads_bikelanes <pbf>
diff /tmp/base.fp /tmp/new.fp
```

When `processing.Dockerfile` differs between the two (e.g. other Lua packages), the base needs its own image: `docker build -f /tmp/base/processing.Dockerfile -t processing:base /tmp/base`, then set `PROFILE_IMAGE=processing:base` for its run.

Equal fingerprints mean equal Lua output, so the topic SQL produces the same result too. A change that touches SQL still needs the `test-processing-diff` skill.

## Compare osm2pgsql builds

`PROFILE_IMAGE=<image>` runs the same Lua with another osm2pgsql build. It has to be a LuaJIT build: `roads_bikelanes` needs FFI, which the Debian package (Lua 5.3) does not have. Compare fingerprints the same way. Another libosmium version can move a few computed points (error table) by about 1 nm.

## Timing noise

Docker Desktop on the Mac shares the CPU with everything else; the same run varies by 20–30 % when another stack is busy. Watch `uptime` during runs, alternate old and new code, and compare the fastest of several runs.
