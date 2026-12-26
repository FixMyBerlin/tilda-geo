import { chmod, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { S3Client } from 'bun'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { backupDatabase } from './backupDatabase'

// `psql` and `pg_dump` are small stubs on the PATH. The `pg_dump` stub writes its arguments into the dump file.
const writeDump = 'for arg; do case $arg in --file=*) echo "$@" > "${arg#--file=}";; esac; done'
let dir: string
const uploads = new Map<string, string>()

async function stub(name: string, script: string) {
  await Bun.write(join(dir, name), `#!/bin/sh\n${script}\n`)
  await chmod(join(dir, name), 0o755)
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'backup-test-'))
  await stub('psql', 'echo t')
  await stub('pg_dump', writeDump)
  vi.stubEnv('PATH', `${dir}:${process.env.PATH}`)
  vi.stubEnv('ENVIRONMENT', 'production')
  vi.useFakeTimers({ now: new Date('2026-12-28T00:20:00Z') })
  uploads.clear()
  vi.spyOn(S3Client.prototype, 'write').mockImplementation(async (key, file) => {
    uploads.set(String(key), await (file as Blob).text())
    return 1
  })
})

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  await rm(dir, { recursive: true, force: true })
})

describe('backupDatabase', () => {
  test('stores one file per schema', async () => {
    await backupDatabase()
    expect([...uploads.keys()]).toEqual([
      'tilda-production/2026/12/28/0020-prisma.dump',
      'tilda-production/2026/12/28/0020-history.dump',
    ])
    expect([...uploads.values()].join()).not.toContain('--schema-only')
  })

  test('stores no data outside of production', async () => {
    vi.stubEnv('ENVIRONMENT', 'staging')
    await backupDatabase()
    expect([...uploads.keys()][0]).toBe('tilda-staging/2026/12/28/0020-prisma.dump')
    for (const file of uploads.values()) expect(file).toContain('--schema-only')
  })

  test('leaves out history as long as the schema does not exist', async () => {
    await stub('psql', 'echo f')
    await backupDatabase()
    expect(uploads.size).toBe(1)
  })

  test('fails when it cannot find out whether history exists', async () => {
    await stub('psql', 'exit 1')
    await expect(backupDatabase()).rejects.toThrow()
  })

  test('fails and stores nothing when the dump breaks off', async () => {
    await stub('pg_dump', `${writeDump}\nexit 1`)
    await expect(backupDatabase()).rejects.toThrow()
    expect(uploads.size).toBe(0)
  })

  test('fails when the upload fails', async () => {
    vi.spyOn(S3Client.prototype, 'write').mockRejectedValue(new Error('403'))
    await expect(backupDatabase()).rejects.toThrow('403')
  })
})
