import type { Prisma } from '@/prisma/generated/client'
import { geoDataClient } from '@/server/prisma-client.server'

const isStatementTimeout = (error: unknown) =>
  /statement timeout|57014/.test(error instanceof Error ? error.message : String(error))

/**
 * Runs `query` on the geo database with a statement timeout of `ms` for this transaction only.
 * `undefined` when a statement timed out.
 */
export async function withStatementTimeout<T>(
  ms: number,
  query: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  try {
    return await geoDataClient.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('statement_timeout', ${String(ms)}, TRUE)`
        return query(tx)
      },
      { timeout: ms + 5_000 },
    )
  } catch (error) {
    if (isStatementTimeout(error)) return undefined
    throw error
  }
}
