# osm2pgsql patch: topic Lua in several threads

osm2pgsql calls the Lua functions of a topic (`process_node`, `process_way`, `process_relation`) in one thread. [`parallel-lua.patch`](parallel-lua.patch) lets it use several. The patch is made for osm2pgsql 2.3.1 and applied in [`processing.Dockerfile`](../../processing.Dockerfile).

## Setting

`osm2pgsqlLuaThreads` in [`topics.const.ts`](../constants/topics.const.ts). The value 1 means off: osm2pgsql then works as without the patch. Use at most 8, one per CPU of the servers.

With more than one thread, the log has the line `Running Lua callbacks in 4 threads.` for each topic that uses them.

Each thread needs its own memory. `roads_bikelanes` on Brandenburg takes 1.3 GB with 4 threads and 0.7 GB with one.

[`OSM2PGSQL_NUMBER_PROCESSES`](../docs/osm2pgsql-number-processes.md) is independent of it and sets the threads for clustering and indexes.

### Temporary: set it per run

To measure several thread counts on staging without a deploy for each, `OSM2PGSQL_LUA_THREADS` (1 to 8) replaces the value for one run:

```bash
OSM2PGSQL_LUA_THREADS=4 docker compose up processing
```

Do not put it into `.env` on the servers. After the measurement, revert the commit that added it, then set `osm2pgsqlLuaThreads`.

## What a topic must not do

- **Remember something from one object for a later one.** Each thread sees only some of the objects, in no fixed order. Rows then go missing or get wrong values, without an error. A cache that only saves work is fine.
- **Rely on the order of the rows.** Rows with equal geometry can end up in another order.

A topic that needs to remember something goes into `singleLuaThreadTopics` in [`topics.const.ts`](../constants/topics.const.ts) and always runs with one thread.

To check a topic, run it twice with `SKIP_UNCHANGED=0` and `SKIP_DOWNLOAD=1`:

1. One thread and [`PROCESSING_DIFFING_MODE=reference`](../README.md#reference).
2. 4 threads and `PROCESSING_DIFFING_MODE=fixed`. The log must show `Diffing: Update diffs (fixed)`, and no `_diff` table may exist afterwards.

This compares ids and tags, not geometries. It leaves out `todos_lines`.

When you compare `todos_lines` yourself, a few rows can differ between two runs, also with one thread: the todo `currentness_too_old` depends on the age of an object in days at the time of the run.

For `roads_bikelanes`, put back the same `is_sidepath_estimation.csv` before the second run, because every run overwrites it. The skill [test-processing-diff](../../.agents/skills/test-processing-diff/SKILL.md) has the commands.

## How it works

- Each thread loads the topic Lua again and has its own Lua state and database connections. All threads write into the same tables.
- The main thread reads the file and hands out the objects in batches. It waits when the threads fall behind.
- An error in a thread ends the run with the Lua message, like an error with one thread.
- The threads and their memory are gone before osm2pgsql clusters the tables and builds the indexes.
- Some osm2pgsql features need one thread: slim mode, flat node files, `select_relation_members`, `after_nodes` / `after_ways` / `after_relations`, expire outputs and id caches. With these it logs a warning and uses one thread. Our topics use none of them.
- With several threads, the log level `debug` reports 0 inserted rows per table.

## Update osm2pgsql

The build fails when the patch does not fit a new version. Then apply it by hand to a checkout of the new tag, check that threads share no new `static` variable, and write the patch again with `git diff`. Check all topics as described above.

The patch changes osm2pgsql code and therefore has its license, GPL-2.0-or-later.
