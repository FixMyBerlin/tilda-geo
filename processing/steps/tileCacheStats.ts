import { open, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { sql } from 'bun'

/** The cache entry starts with binary data, then `KEY: …`, then the response headers. */
const HEAD_BYTES = 2048
const PARALLEL_READS = 64
/** Reading stops here, so a huge cache does not hold up the run. */
const MAX_DURATION_MS = 3 * 60 * 1000

/**
 * Areas are counted from this zoom on: a tile is ~6 km wide in Germany, small enough to belong to
 * one district. Tiles of lower zooms cover many districts.
 */
const AREA_ZOOM = 12
const MAX_AREAS = 50

type Count = { tiles: number; bytes: number }

export type TileCacheStats = {
  collected_at: string
  duration_ms: number
  /** `false`: reading hit the time limit, the numbers cover only a part of the cache */
  complete: boolean
  total: Count
  /** Tiles without features (HTTP 204), included in all numbers */
  empty_tiles: number
  /** Files that hold no tile, e.g. cached 404s */
  other_files: number
  by_format: Record<string, Count>
  by_zoom: Record<string, Count>
  by_source: Record<string, Count>
  /** The districts with the most tiles from zoom `AREA_ZOOM` on. Empty when the lookup failed. */
  areas: ({ name: string } & Count)[]
}

/**
 * Format of the key: `proxy_cache_key` in configs/nginx.conf.
 */
export function parseCacheEntry(head: string) {
  const match = head.match(
    /\nKEY: (?<format>mvt|mlt)\/(?<source>[^\n]+)\/(?<z>\d+)\/(?<x>\d+)\/(?<y>\d+)\nHTTP\/[\d.]+ (?<status>\d+)/,
  )
  if (!match?.groups) return null
  const { format, source, z, x, y, status } = match.groups
  if (status !== '200' && status !== '204') return null
  return {
    format: format!,
    source: source!,
    z: Number(z),
    x: Number(x),
    y: Number(y),
    isEmpty: status === '204',
  }
}

async function readEntry(path: string) {
  try {
    await using file = await open(path)
    const { size } = await file.stat()
    const { buffer, bytesRead } = await file.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0)
    return { size, entry: parseCacheEntry(buffer.toString('latin1', 0, bytesRead)) }
  } catch {
    // Nginx may remove or replace an entry at any time.
    return null
  }
}

function add(counts: Map<string, Count>, key: string, tiles: number, bytes: number) {
  const count = counts.get(key) ?? { tiles: 0, bytes: 0 }
  count.tiles += tiles
  count.bytes += bytes
  counts.set(key, count)
}

const byTilesDesc = ([, a]: [string, Count], [, b]: [string, Count]) => b.tiles - a.tiles

/** Name of the district (or city state) at the center of each tile of `AREA_ZOOM`. */
async function districtNames(tiles: { x: number; y: number }[]) {
  const [table] = await sql`SELECT to_regclass('public.boundaries') IS NOT NULL AS exists`
  if (!table.exists) return null
  if (tiles.length === 0) return new Map<string, string>()

  const rows: { x: number; y: number; name: string }[] = await sql.begin(async (tx) => {
    await tx`SET LOCAL statement_timeout = '60s'`
    return tx`
      WITH districts AS MATERIALIZED (
        SELECT tags ->> 'name' AS name, tags ->> 'admin_level' AS level, geom
        FROM public.boundaries
        WHERE tags ->> 'admin_level' IN ('4', '6')
      )
      SELECT DISTINCT ON (t.x, t.y) t.x, t.y, districts.name
      FROM jsonb_to_recordset(${{ tiles }}::jsonb -> 'tiles') AS t (x int, y int)
      JOIN districts
        ON ST_Intersects(districts.geom, ST_Centroid(ST_TileEnvelope(${AREA_ZOOM}, t.x, t.y)))
      -- City states have no level 6
      ORDER BY t.x, t.y, districts.level DESC
    `
  })
  return new Map(rows.map((row) => [`${row.x}/${row.y}`, row.name]))
}

/**
 * Summary of the tiles in the nginx cache: each file is one tile in one format that was requested
 * at least once since the cache was cleared, by a user or by the cache warming.
 */
export async function collectTileCacheStats(cacheDir: string): Promise<TileCacheStats | null> {
  const start = Date.now()
  const paths = (await readdir(cacheDir, { recursive: true, withFileTypes: true }).catch(() => []))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
  if (paths.length === 0) return null

  const total: Count = { tiles: 0, bytes: 0 }
  let emptyTiles = 0
  let otherFiles = 0
  const byFormat = new Map<string, Count>()
  const byZoom = new Map<string, Count>()
  const bySource = new Map<string, Count>()
  const byAreaTile = new Map<string, Count>()

  let next = 0
  const readNext = async () => {
    while (next < paths.length && Date.now() - start < MAX_DURATION_MS) {
      const result = await readEntry(paths[next++]!)
      if (!result) continue
      const { entry, size } = result
      if (!entry) {
        otherFiles++
        continue
      }
      total.tiles++
      total.bytes += size
      if (entry.isEmpty) emptyTiles++
      add(byFormat, entry.format, 1, size)
      add(byZoom, String(entry.z), 1, size)
      add(bySource, entry.source, 1, size)
      if (entry.z >= AREA_ZOOM) {
        const scale = 2 ** (entry.z - AREA_ZOOM)
        add(byAreaTile, `${Math.floor(entry.x / scale)}/${Math.floor(entry.y / scale)}`, 1, size)
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_READS }, readNext))

  const names = await districtNames(
    [...byAreaTile.keys()].map((key) => {
      const [x, y] = key.split('/').map(Number)
      return { x: x!, y: y! }
    }),
  ).catch((error) => {
    console.warn('[WARNING] Finishing up: ⚠️ No districts for the tile cache stats:', error)
    return null
  })
  const byArea = new Map<string, Count>()
  for (const [key, { tiles, bytes }] of names ? byAreaTile : []) {
    add(byArea, names!.get(key) ?? 'unknown', tiles, bytes)
  }

  return {
    collected_at: new Date(start).toISOString(),
    duration_ms: Date.now() - start,
    complete: next >= paths.length,
    total,
    empty_tiles: emptyTiles,
    other_files: otherFiles,
    by_format: Object.fromEntries(byFormat),
    by_zoom: Object.fromEntries(byZoom),
    by_source: Object.fromEntries([...bySource].sort(byTilesDesc)),
    areas: [...byArea]
      .sort(byTilesDesc)
      .slice(0, MAX_AREAS)
      .map(([name, count]) => ({ name, ...count })),
  }
}
