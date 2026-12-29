import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'
import { applyDevPortSlotToProcessEnv } from './scripts/predev/devPortSlot'
import { loadEnvFiles } from './scripts/shared/loadEnvFiles'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
loadEnvFiles([
  // Repo-level env first so webServer (bun run dev) gets DATABASE_* etc.
  path.resolve(__dirname, '../.env'),
  // Worktree-isolated dev stacks put DEV_STACK_ID in repo-root .env.local. Load it so the test
  // process matches `bun run dev` stack context. Host ports default to 5432/3000 unless overridden.
  path.resolve(__dirname, '../.env.local'),
  // Test-only variables; both files can only add variables that are not set yet.
  path.resolve(__dirname, '.env'),
  path.resolve(__dirname, '.env.test'),
])

// A worktree on a port slot runs its dev server (and its own db) on offset ports; without this the
// suite would silently target the default stack on 5173 — another checkout's app and database.
const baseURL = applyDevPortSlotToProcessEnv().appOrigin

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'bun run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
