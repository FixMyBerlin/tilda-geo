# Tile Cache

## Setup

We use Nginx as a reverse proxy to cache tiles produced by the Martin Tile Server.
Code: [`configs/nginx.conf`](/configs/nginx.conf)

- We rely on our daily processing and cache warming to refresh the cache once a day
- Nginx keeps tiles until the next processing run clears the cache. A tile older than 8 hours is served once more and refreshed in the background, in case a run could not clear the cache
- Tiles without features (HTTP 204) are cached for 10 minutes, because a table can be empty for a moment while a processing run fills it
- After 1 hour, the user's browser checks for fresh data using `ETag` (via `must-revalidate`)
  - If the content hasn't changed, the server returns `304 Not Modified`
  - If the content has changed (after the daily cache flush), the new tile is returned

## One entry per tile and format

The cache key is `<format>/<source>/<z>/<x>/<y>`. All clients share this entry, and so does the cache warming.

The format is `mvt` or `mlt`. A client that sends `Accept: application/vnd.maplibre-tile` gets MLT (MapLibre Tiles), all others get MVT. Our map and the cache warming use MVT.

Which website or browser asks makes no difference: Nginx sends every request to Martin in the same form, ignores Martin's `Vary` header and sets the CORS header itself.

To check it, request a tile twice with a different `Origin`. The second response must have `X-Cache-Status: HIT`.

## Cache Warming

In [`processing/steps/cache.ts`](/processing/steps/cache.ts), we remove the tile cache once fresh data has been processed. Since the tile server produces tiles on-the-fly from a PostgreSQL database, this could lead to high load on first access.

To avoid this, the script executes [`warmCache.ts`](/app/src/server/api/private/warmCache.ts), which pre-generates the most frequently used tiles — particularly those at low zoom levels that are more computationally expensive.

The `cacheWarming` config on `prisma."Region"` (editable via `/admin/regions`) defines which layers and geographic bounds to pre-warm.

## Decide what to warm

For developers and admins who edit `cacheWarming` of a region. Every tile we warm costs time after each processing run, so we only want to warm what users open. To see that, each run counts the cached tiles right before it clears the cache.

Open `/admin/processing/<run>` and look at the tiles by zoom, source and district:

- Many tiles in a district above the warmed zooms: users open this area, so warming one more zoom there can help.
- Few tiles there: hardly anyone looks at this area, so warming can be reduced.

Ignore the warmed zooms themselves. They are always full, whether somebody opened them or not. The numbers show which tiles were opened at least once, not how often.

## Changes between processing runs

Nothing clears the cache when an app deploy changes the generalization functions or when a public table is changed by hand. Until the next run, users may see old tiles. If that matters, run the processing or empty `cache_proxy/` on the server.

## Changing the config

`docker compose up` does not notice a change in `configs/nginx.conf` or `configs/martin*.yaml`, so a deploy does not apply it. Restart the container after the deploy, once per server: `docker restart tiles_proxy` for Nginx, `docker restart tiles` for Martin.

There is no Nginx in local development; the app talks to Martin directly.
