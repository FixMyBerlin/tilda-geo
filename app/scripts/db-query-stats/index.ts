#!/usr/bin/env bun
// Shows which queries cost the database the most time. See docs/Database-Performance.md

import { parseArgs } from 'node:util'
import { z } from 'zod'
import { composeContainerPrefixFromEnv } from '../predev/ensureDevStack'

const HELP = `db-query-stats — which queries cost the database the most time

Usage:
  bun run db-query-stats <local|staging|production> [total|mean|calls|reset] [limit]

  total   Order by total time (default)
  mean    Order by time per call, only queries with 5 or more calls
  calls   Order by number of calls
  reset   Start counting from zero
  limit   Number of rows (default 20)

How to read the output: docs/Database-Performance.md
`

// The ssh hosts are set up with our internal docs, see docs/Database-Performance.md
const SSH_HOSTS = { staging: 'tilda-staging', production: 'tilda-production' }

// `mean` leaves out rare queries, because a single slow admin query would hide the rest.
const LISTS = {
  total: { orderBy: 'sum(total_exec_time)', minCalls: 1 },
  mean: { orderBy: 'sum(total_exec_time) / sum(calls)', minCalls: 5 },
  calls: { orderBy: 'sum(calls)', minCalls: 1 },
}

const argsSchema = z.tuple([
  z.enum(['local', 'staging', 'production']),
  z.enum(['total', 'mean', 'calls', 'reset']).default('total'),
  z.coerce.number().int().positive().default(20),
])

type Environment = z.infer<typeof argsSchema>[0]
type List = keyof typeof LISTS

function parseCliArgs() {
  const { values, positionals } = parseArgs({
    options: { help: { type: 'boolean', short: 'h' } },
    allowPositionals: true,
  })
  if (values.help) {
    console.log(HELP)
    process.exit(0)
  }

  const [environment, action, limit] = positionals
  const result = argsSchema.safeParse([environment, action, limit])
  if (!result.success || positionals.length > 3) {
    console.error(HELP)
    process.exit(1)
  }
  return result.data
}

function listSql(list: List, limit: number) {
  const { orderBy, minCalls } = LISTS[list]
  return `
    SELECT stats_reset::timestamp(0) AS counting_since, dealloc AS evicted_queries
    FROM pg_stat_statements_info;

    SELECT
      sum(calls) AS calls,
      round(sum(total_exec_time)::numeric / 1000, 1) AS total_s,
      round((sum(total_exec_time) / sum(calls))::numeric, 1) AS mean_ms,
      round(max(max_exec_time)::numeric) AS max_ms,
      round(sum(rows) / sum(calls), 1) AS rows_per_call,
      round(100 * sum(shared_blks_hit) / nullif(sum(shared_blks_hit + shared_blks_read), 0)) AS cache_pct,
      -- Tile queries that read a table directly all start the same, only the table tells them apart.
      (
        SELECT string_agg(DISTINCT replace(match[1], '"', ''), ', ')
        FROM regexp_matches(query, '(?:FROM|JOIN)\\s+("?\\w+"?\\."?\\w+"?)', 'gi') AS match
      ) AS tables,
      left(regexp_replace(query, '\\s+', ' ', 'g'), 120) AS query
    FROM pg_stat_statements
    WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      AND query NOT LIKE '%pg_stat_statements%'
    -- Processing recreates its tables every night, and Postgres then counts the same query as a new one.
    GROUP BY pg_stat_statements.query
    HAVING sum(calls) >= ${minCalls}
    ORDER BY ${orderBy} DESC
    LIMIT ${limit};
  `
}

function psqlCommand(environment: Environment) {
  // `psql` in the container instead of `Bun.sql`, which cannot connect over ssh. It would need an open
  // tunnel and the password of the server. The container knows its own user and database.
  // `--single-transaction` leaves nothing behind when the statistics are not set up yet.
  const psql =
    'psql --quiet --single-transaction --set=ON_ERROR_STOP=1 --pset=pager=off --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"'

  if (environment === 'local') {
    const container = `${composeContainerPrefixFromEnv()}db`
    console.log(`Database container: ${container}`)
    return ['docker', 'exec', '-i', container, 'sh', '-c', psql]
  }
  return ['ssh', SSH_HOSTS[environment], `docker exec -i db sh -c '${psql}'`]
}

const [environment, action, limit] = parseCliArgs()

// Not in `public`, where Martin and audit-public-schema look at every object.
const sql = `
  SET client_min_messages = warning;
  SET statement_timeout = '30s';
  CREATE SCHEMA IF NOT EXISTS query_stats;
  CREATE EXTENSION IF NOT EXISTS pg_stat_statements SCHEMA query_stats;
  SET search_path = query_stats;
  ${action === 'reset' ? 'SELECT pg_stat_statements_reset() AS reset_at;' : listSql(action, limit)}
`

const psql = Bun.spawn(psqlCommand(environment), {
  stdin: new Blob([sql]),
  stdout: 'inherit',
  stderr: 'inherit',
})
process.exit(await psql.exited)
