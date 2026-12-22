# Tile Cache

## Setup

We use Nginx as a reverse proxy to cache tiles produced by the Martin Tile Server.
Code: [`configs/nginx.conf`](/configs/nginx.conf)

- We rely on our daily processing and cache warming to refresh the cache once a day
- Nginx keeps tiles until the next processing run clears the cache. As a safety net for a run that could not clear it, a tile older than 8 hours is served once more and refreshed in the background. Tiles without features (HTTP 204) are cached for 10 minutes, because a table can be empty for a moment while a processing run fills it
- After 1 hour, the user's browser checks for fresh data using `ETag` (via `must-revalidate`)
  - If the content hasn't changed, the server returns `304 Not Modified`
  - If the content has changed (after the daily cache flush), the new tile is returned

## One entry per tile and format

The cache key is `<format>/<source>/<z>/<x>/<y>`. All clients share this entry, and so does the cache warming.

Martin's `Vary` header lists `Accept-Encoding` and `Origin`. If Nginx followed it, every website and every browser with another `Accept-Encoding` got its own copy, and the warmed tiles (requested without `Origin`) were never used by a browser. So Nginx ignores that `Vary`, sends each request to Martin in one normalized form and sets the CORS header itself.

To check it, request a tile twice with a different `Origin`. The second response must have `X-Cache-Status: HIT`.

## Cache Warming

In [`processing/steps/cache.ts`](/processing/steps/cache.ts), we remove the tile cache once fresh data has been processed. Since the tile server produces tiles on-the-fly from a PostgreSQL database, this could lead to high load on first access.

To avoid this, the script executes [`warmCache.ts`](/app/src/server/api/private/warmCache.ts), which pre-generates the most frequently used tiles — particularly those at low zoom levels that are more computationally expensive.

The `cacheWarming` config on `prisma."Region"` (editable via `/admin/regions`) defines which layers and geographic bounds to pre-warm.

## What is in the cache

Before a processing run clears the cache, [`tileCacheStats.ts`](/processing/steps/tileCacheStats.ts) summarizes it: tiles and bytes by format, zoom, source and district. The summary is

- a line `Tile cache before clearing` in the processing log
- `public.meta.tile_cache`, shown at `/admin/processing/<run>` and returned by the MCP tool `processing_runs_get`

It counts tiles that were requested at least once, by a user or by the cache warming. It does not know how often. The bytes are the size on disk. Warmed zooms are always complete, so look at the zooms above them to see what users open.

## Changes between processing runs

Nothing clears the cache when an app deploy changes the generalization functions or when a public table is changed by hand. Until the next run, users may see old tiles. If that matters, run the processing or empty `cache_proxy/` on the server.

## Changing the config

`docker compose up` does not notice a change in `configs/nginx.conf` or `configs/martin*.yaml`. The deploy recreates both containers. Locally, run this in the repo root once:

```bash
docker compose up -d --no-deps --force-recreate tiles
```

There is no Nginx in local development; the app talks to Martin directly.
