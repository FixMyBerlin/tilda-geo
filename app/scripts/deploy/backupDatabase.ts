/**
 * Backup of the schemas that nobody can rebuild, see docs/Backup.md.
 * Any error ends with exit code 1. A deploy then stops before the migrations, and the crontab line of the nightly run sends a mail.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { UTCDate } from '@date-fns/utc'
import { $, S3Client } from 'bun'
import { format } from 'date-fns'
import { pgDumpArchiveFlags } from '@/server/dataSchema/pgDumpArchiveFlags'

export async function backupDatabase() {
  const bucket = new S3Client({
    endpoint: 'https://s3.fr-par.scw.cloud',
    region: 'fr-par',
    accessKeyId: process.env.BACKUP_S3_KEY,
    secretAccessKey: process.env.BACKUP_S3_SECRET,
    bucket: process.env.BACKUP_S3_BUCKET,
  })
  const environment = process.env.ENVIRONMENT
  // Only production has data worth keeping. Elsewhere the same steps run, but the files have the table structure only.
  const contentFlags = environment === 'production' ? [] : ['--schema-only']

  // `history` has a file of its own, and `pg_dump` fails when the only schema it should dump does not exist.
  // That is the case in the backup before the migration that creates `history`.
  const hasHistory = await $`psql -XAtc "SELECT to_regnamespace('history') IS NOT NULL"`.text()
  const schemas = hasHistory.trim() === 't' ? ['prisma', 'history'] : ['prisma']

  const keyPrefix = `tilda-${environment}/${format(new UTCDate(), 'yyyy/MM/dd/HHmm')}`
  const tempDir = await mkdtemp(join(tmpdir(), 'backup-'))
  try {
    for (const schema of schemas) {
      const path = join(tempDir, `${schema}.dump`)
      await $`pg_dump ${pgDumpArchiveFlags} ${contentFlags} --lock-wait-timeout=10min --schema=${schema} --file=${path}`

      const key = `${keyPrefix}-${schema}.dump`
      await bucket.write(key, Bun.file(path), { storageClass: 'ONEZONE_IA' })
      console.log(`Stored ${key} (${Bun.file(path).size} bytes)`)
    }
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  await backupDatabase()
}
