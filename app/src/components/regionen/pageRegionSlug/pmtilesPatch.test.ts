import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

// `patches/pmtiles@4.4.1.patch` adds `encoding` to the TileJSON of the pmtiles protocol, and the
// `pmtiles` alias in vite.config.ts builds the package from that patched source. The patch only applies
// to pmtiles 4.4.1: after a version bump without the upstream fix (protomaps/PMTiles#693), MapLibre would
// decode MapLibre Tiles (MLT) as MVT and every dataset with `tileEncoding: 'mlt'` would stop rendering.
describe('pmtiles patch', () => {
  test('the pmtiles source sets `encoding` in the TileJSON', () => {
    const source = readFileSync(
      path.join(process.cwd(), 'node_modules/pmtiles/src/index.ts'),
      'utf8',
    )
    const adapters = readFileSync(
      path.join(process.cwd(), 'node_modules/pmtiles/src/adapters.ts'),
      'utf8',
    )
    expect(
      source.includes('export function tileTypeEncoding') &&
        adapters.includes('encoding: tileTypeEncoding('),
      'pmtiles has no `encoding` in its TileJSON. Re-apply patches/pmtiles@4.4.1.patch to the new version, or remove the patch and the alias in vite.config.ts if the release has protomaps/PMTiles#693',
    ).toBe(true)
  })
})
