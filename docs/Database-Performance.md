# Database Performance

Use this doc when a page is slow, when you look for an N+1 query, or for a performance review. Start from the real numbers, not from reading code.

Two sources show which queries are slow or run too often:

- Query statistics (`pg_stat_statements`): which queries cost the most time in total, and which run very often. Local, staging and production.
- Slow query log: single queries that took longer than 500 ms, and queries that waited longer than 1 s for a lock. Staging and production only. Parameter values are not logged, because they can hold user data. Values written directly into the SQL text are logged.

Both are set up in [`configs/postgres.conf`](/configs/postgres.conf), the local statistics in [`configs/postgres.development.conf`](/configs/postgres.development.conf).

## Ask the user first

Reading and resetting the local statistics is always fine. Ask before you:

- connect to staging or production, unless the user already told you to use that server.
- run `reset` on a server. It deletes the numbers for everyone.
- restart the db container on a server. App and tiles have no database for a few seconds.
- run `EXPLAIN ANALYZE` on production, or anywhere on something other than a `SELECT`. It executes the query.

## Read the statistics

Run this from `app/`:

```bash
bun run db-query-stats staging total
```

Arguments: `<local|staging|production> [total|mean|calls|reset] [limit]`. The second one is the order of the list:

- `total` (default): total time. Start here, these queries cost the server the most.
- `mean`: time per call, only queries with 5 or more calls. Shows single slow queries.
- `calls`: number of calls. Many calls with a small `mean_ms` point to an N+1 query.
- `reset`: shows no list, but starts counting from zero, e.g. to measure before and after a fix.

`limit` is the number of rows, 20 by default.

The servers are read over ssh, which needs access to them. The [internal docs](https://github.com/FixMyBerlin/dev-documentation/blob/main/server-management/ionos-tilda.md#database-performance-performance) explain the ssh setup, how to read the slow query log and how to restart the database on a server.

The first run on a database creates the schema `query_stats` with the extension. The error `pg_stat_statements must be loaded via "shared_preload_libraries"` means the db container still runs with an old config. Locally, run `docker restart -t 120 db`. For a server, see the internal docs.

## Read the output

- `counting_since`: start of the measured time.
- `evicted_queries`: when this is not 0, rare queries are missing from the list.
- `calls`: number of calls.
- `total_s`: total time in seconds.
- `mean_ms`, `max_ms`: average and slowest call in milliseconds.
- `rows_per_call`: rows returned or changed per call.
- `cache_pct`: share of the data found in the Postgres cache. With a low value, the query reads a lot from outside of it, often from disk.
- `tables`: tables the query reads. Empty for the tiles of the map, their `query` starts with the layer, e.g. `atlas_generalized_roads`.
- `query`: the first 120 characters. Values are replaced by `$1`, `$2`.

The numbers include the app, the tile server Martin and part of the nightly processing. Not counted are:

- `CREATE TABLE … AS`, which does most of the work in processing. Use the timings in `/admin/processing` for that.
- Queries that read through a cursor, which probably includes the large exports with `ogr2ogr`.
- `CREATE`, `DROP`, `VACUUM` and the like.

## Find N+1 queries locally

1. `bun run db-query-stats local reset`
2. Open the page once.
3. `bun run db-query-stats local calls`

A query that ran once per list item is an N+1 query.

The script uses the local stack of the checkout you run it in and prints the name of its db container. Check that this is the database your page uses.

## Performance review

1. Read `total`, `mean` and `calls` on production. The local tables are too small to show slow queries.
2. Run `EXPLAIN (ANALYZE, BUFFERS)` on staging for the queries at the top. Replace `$1`, `$2` with real values.
3. Report the findings with their numbers, and fix what the user picks.
4. After the deploy, `reset` the statistics and compare after a few days.

Do this about every three months and after large features. Do not add an index without a query that needs it.
