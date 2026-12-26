/** @type {import('knip').KnipConfig} */
// @see https://github.com/FixMyBerlin/fixmyskills/blob/main/skills/tech-stack/references/knip.md
const strict = process.env.KNIP_STRICT === '1'

export default {
  entry: [
    'src/routes/**/*.{ts,tsx}',
    'src/**/*.test.{ts,tsx}',
    'src/server/instrumentation/nitro-*.plugin.server.ts',
    'scripts/**/*.{ts,js}',
    '../.github/scripts/generate-deploy-env.ts',
    'tests/**/*.ts',
    'prisma/seeds/**/*.ts',
  ],
  ignoreFiles: ['scripts/StaticDatasets/geojson/**'],
  ignoreIssues: {
    'scripts/StaticDatasets/types.ts': ['exports', 'types'],
    // Consumed by ../.github/scripts/generate-deploy-env.ts (outside app/ workspace)
    'src/components/shared/utils/getAppBaseUrl.ts': ['exports'],
    'src/components/shared/utils/getCachelessTilesUrl.ts': ['exports'],
    'src/components/shared/utils/getTilesUrl.ts': ['exports'],
  },
  ignoreBinaries: ['gdal', 'gdalinfo', 'ogr2ogr', 'ogrinfo', 'pg_dump', 'psql'],
  ignoreDependencies: [
    // Tests import `vitest` from Bun itself, so it is not in `package.json`
    'vitest',
    '@tanstack/router-plugin',
    // `bun lint` loads them, see `plugins` in `bunfig.toml`
    'eslint-plugin-compat',
    '@tanstack/eslint-plugin-router',
    // Used in symlinked tilda-static-data geojson scripts (gitignored; see static-datasets-link)
    'papaparse',
    '@types/papaparse',
    // Direct deps for `update-browserslist-db` (not imported in app code)
    'baseline-browser-mapping',
    'caniuse-lite',
  ],
  rules: {
    files: 'error',
    dependencies: 'error',
    devDependencies: 'error',
    unlisted: 'error',
    binaries: 'error',
    exports: strict ? 'error' : 'warn',
    types: strict ? 'error' : 'warn',
    enumMembers: strict ? 'error' : 'warn',
    duplicates: 'warn',
  },
}
