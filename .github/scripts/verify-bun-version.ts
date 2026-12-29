#!/usr/bin/env bun

// `.bun-version` is the one Bun version for local dev, CI (setup-bun `bun-version-file`) and both
// Docker images; `engines.bun` in `app/package.json` names it as the minimum. Dependabot bumps the
// `oven/bun` tags in the Dockerfiles; this check then fails until `.bun-version` and `engines.bun`
// name the same version, so a Bun upgrade is always a deliberate change.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const REPO_ROOT = resolve(import.meta.dir, '..', '..')
const DOCKERFILES = ['app.Dockerfile', 'processing.Dockerfile']

const expected = readFileSync(resolve(REPO_ROOT, '.bun-version'), 'utf8').trim()
const errors: string[] = []

if (!/^\d+\.\d+\.\d+$/.test(expected)) {
  errors.push(`.bun-version must be an exact version like 1.5.0, got "${expected}"`)
}

for (const file of DOCKERFILES) {
  const content = readFileSync(resolve(REPO_ROOT, file), 'utf8')
  const tags = [...content.matchAll(/^FROM\s+oven\/bun:(\S+)/gm)].map((match) => match[1])
  if (tags.length === 0) errors.push(`${file}: no "FROM oven/bun:<version>-debian" line`)
  for (const tag of tags) {
    if (tag !== `${expected}-debian`) {
      errors.push(`${file}: oven/bun:${tag} does not match .bun-version ${expected}`)
    }
  }
}

const appPackage = JSON.parse(readFileSync(resolve(REPO_ROOT, 'app', 'package.json'), 'utf8')) as {
  engines?: { bun?: string }
}
const engines = appPackage.engines?.bun
if (engines !== `>=${expected}`) {
  errors.push(`app/package.json: engines.bun is "${engines}", expected ">=${expected}"`)
}

if (errors.length > 0) {
  console.error('Bun version check failed:')
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}

console.log(
  `Bun version check passed: ${expected} in .bun-version, app/package.json engines and ${DOCKERFILES.join(', ')}`,
)
