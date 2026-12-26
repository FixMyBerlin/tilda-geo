import { join } from 'node:path'
import { repoRootFromApp } from './ensureEnv'
import { logErr, logOk, logWarn } from './predevLog'

const label = 'Bun version'

/** Asks the GitHub releases, because the installer from bun.sh downloads Bun from there. */
async function fetchLatestBunVersion() {
  try {
    // Redirects to `…/releases/tag/bun-v1.5.0`
    const response = await fetch('https://github.com/oven-sh/bun/releases/latest', {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    })
    return response.headers.get('location')?.split('/bun-v')[1] ?? null
  } catch {
    // Without a network connection there is no update hint
    return null
  }
}

/**
 * Warns when the local Bun differs from `.bun-version` (the version of CI and the server images),
 * and when a newer Bun release than `.bun-version` is out.
 */
export async function checkBunVersion() {
  try {
    const expected = (await Bun.file(join(repoRootFromApp(), '.bun-version')).text()).trim()
    const latest = await fetchLatestBunVersion()
    let ok = true

    if (Bun.version !== expected) {
      ok = false
      logWarn(
        label,
        `local Bun is ${Bun.version}, but .bun-version (CI and server) is ${expected} — install it with \`curl -fsSL https://bun.sh/install | bash -s "bun-v${expected}"\``,
      )
    }

    if (latest && Bun.semver.order(latest, expected) === 1) {
      ok = false
      logWarn(
        `${label} update available`,
        `Bun ${latest} is out, the project pins ${expected}. Agents: tell the user and ask whether to update (.bun-version, engines.bun in app/package.json, oven/bun tags in app.Dockerfile and processing.Dockerfile; .github/scripts/verify-bun-version.ts checks they match).`,
      )
    }

    if (ok) logOk(`${label} ${expected}`)
  } catch (e) {
    logErr(label, e instanceof Error ? e.message : String(e))
  }
}

if (import.meta.main) {
  await checkBunVersion()
}
