import { defineConfig } from 'oxlint'

export default defineConfig({
  plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'react'],
  options: { typeAware: true },
  ignorePatterns: [
    // TanStack Router codegen; overwritten by `bun run codegen` (see tilda-geo/app)
    '**/routeTree.gen.ts',
    // Vite/Nitro production build output
    '.output/**',
    // Playwright HTML report from `e2e` (gitignored)
    // "playwright-report/**",
  ],
  rules: {
    'typescript/switch-exhaustiveness-check': 'error',
    'typescript/no-floating-promises': 'off',
    'typescript/no-duplicate-type-constituents': 'off',
    'typescript/no-redundant-type-constituents': 'off',
    'typescript/restrict-template-expressions': 'off',
    'typescript/no-base-to-string': 'off',
    'typescript/await-thenable': 'off',
    'typescript/unbound-method': 'off',
    'typescript/no-meaningless-void-operator': 'off',
    'typescript/no-useless-default-assignment': 'off',
    'typescript/no-misused-spread': 'off',
    'typescript/require-array-sort-compare': 'off',
    'typescript/no-array-delete': 'off',
    // Restriction category — keep ESLint recommended coverage (off by default in oxlint)
    'react/unsupported-syntax': 'error',
    // Allow bare `_` (oxlint default ignores `_foo` but not `_`); object config clears defaults
    'eslint/no-unused-vars': [
      'warn',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      },
    ],
  },
  overrides: [
    {
      files: ['tests/**'],
      rules: {
        'react/rules-of-hooks': 'off',
      },
    },
    {
      files: ['**/*.test.ts', '**/*.test.tsx'],
      rules: {
        'typescript/no-non-null-assertion': 'off',
      },
    },
    // Prisma's `browser` and `client` entries pull its runtime (decimal.js etc.) into the browser
    // bundle; client code reads enums from `@/prisma/generated/enums`.
    {
      // `src/server` holds schemas the admin forms import; server-only code there is excluded by name.
      files: [
        'src/components/**',
        'src/routes/**',
        'src/shared/**',
        'src/data/**',
        'src/lib/**',
        'src/server/**',
      ],
      excludeFiles: [
        '**/*.server.ts',
        '**/*.functions.ts',
        '**/*.test.ts',
        'src/routes/api/**',
        'src/server/mcp/**',
      ],
      rules: {
        'eslint/no-restricted-imports': [
          'error',
          {
            paths: ['@/prisma/generated/browser', '@/prisma/generated/client'].map((name) => ({
              name,
              allowTypeImports: true,
              message: 'Import Prisma enums from @/prisma/generated/enums in client code.',
            })),
          },
        ],
      },
    },
    // Browser API guard — only for code that ships to the client (components + route UI).
    // Server code (*.server.ts, *.functions.ts, src/routes/api/**, src/server/**) is excluded:
    // it runs on Bun/Nitro and may use whatever the server runtime supports (Node/Bun APIs).
    {
      files: ['src/components/**', 'src/routes/**'],
      excludeFiles: ['**/*.server.ts', '**/*.functions.ts', 'src/routes/api/**'],
      jsPlugins: [{ name: 'compat', specifier: 'eslint-plugin-compat' }],
      rules: {
        'compat/compat': 'error',
      },
    },
    // TanStack Router rules of the plugin's React config (flat/react-recommended), as errors
    // because lint runs with --deny-warnings. prefer-structural-sharing needs type info oxlint lacks.
    {
      files: ['src/**'],
      jsPlugins: [{ name: 'tanstack-router', specifier: '@tanstack/eslint-plugin-router' }],
      rules: {
        'tanstack-router/create-route-property-order': 'error',
        'tanstack-router/route-param-names': 'error',
        'tanstack-router/no-unselected-router-state': 'error',
      },
    },
  ],
})
