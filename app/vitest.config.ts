import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import type { ViteUserConfig } from 'vitest/config'

// Vitest unit tests use only the repository-root env setup.
// `loadEnv('test', …, 'VITE_')` keeps browser-facing keys and respects CI `VITE_*` overrides.
const repoRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const env = loadEnv('test', repoRoot, 'VITE_')

// Vite 8.3 + vitest/config's `defineConfig` overflows TS comparing Plugin/UserConfig.
export default {
  // Start's plugin compiles test files for the client or the server as the app does (experimental,
  // Vitest 5.1.1+): jsdom tests get client code without server-only imports, node tests get server code.
  // @see https://tanstack.com/start/latest/docs/framework/react/guide/testing
  plugins: [tanstackStart(), react()],
  resolve: {
    alias: [
      { find: '@/scripts', replacement: fileURLToPath(new URL('./scripts', import.meta.url)) },
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  test: {
    dir: './',
    env,
    globals: true,
    setupFiles: './test/setup.ts',
    include: ['**/*.test.ts', '**/*.test.tsx'], // Exclude .spec.ts which are Playwright tests
    maxWorkers: 1,
    fileParallelism: false,
    // Node 26 enables web storage by default and warns without a path.
    execArgv: ['--localstorage-file=:memory:'],
    server: {
      deps: {
        // Zod 4's re-export graph breaks when Vitest loads it as a native external under Bun.
        inline: ['zod'],
      },
    },
  },
} as ViteUserConfig
