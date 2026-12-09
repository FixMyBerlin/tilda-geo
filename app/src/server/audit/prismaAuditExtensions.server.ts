import { auditLogExtension } from '@explita/prisma-audit-log'
import type { PrismaClient } from '@/prisma/generated/client'
import { AUDITED_MODELS } from '@/server/audit/auditAuditedModels.const'
import { getAuditContext } from '@/server/audit/auditContext.server'
import {
  AUDIT_IGNORED_FIELDS,
  AUDIT_SKIP_UPDATE_MODELS,
} from '@/server/audit/auditIgnoredFields.const'

const auditFieldFilters = Object.fromEntries(
  Object.entries(AUDIT_IGNORED_FIELDS).map(([model, fields]) => [model, { exclude: [...fields] }]),
)

const skipUpdateModels = new Set<string>(AUDIT_SKIP_UPDATE_MODELS)

/**
 * Prisma audit logging is two cooperating parts:
 *
 * 1. **Automatic AuditLog rows** — this extension (plus the small `recordId` string fix below)
 *    watches create/update/delete on `AUDITED_MODELS` and writes an AuditLog entry for each.
 *    That happens for every write through the shared `db` client; call sites do not opt in.
 *    The rows are built from what the write returns: an audited `create`/`update` with `select`
 *    logs only the selected fields (an update with `select: { id: true }` logs nothing), and a
 *    nested `create` of a related model gets no row. Audited writes return the full record.
 *
 * 2. **Actor / source attribution** — `getContext` below reads request-scoped ALS from
 *    `auditContext.server` (`runWithAuditContextAsync` + helpers like `adminFormAuditContext`).
 *    Without a wrap, the AuditLog row is still created but unattributed (`{}`: no userId / IP /
 *    changeSource). Write paths that care about who/what caused the change must set that context.
 */
export function extendWithAuditLog(client: PrismaClient) {
  return (
    client
      // Part 1a — coerce AuditLog.recordId to string (Prisma Int/BigInt ids otherwise mismatch).
      .$extends({
        name: 'auditLogRecordIdFix',
        query: {
          auditLog: {
            async createMany({ args, query }) {
              if (Array.isArray(args.data)) {
                args.data = args.data.map((entry) => ({
                  ...entry,
                  recordId: String(entry.recordId),
                }))
              }
              return query(args)
            },
            async create({ args, query }) {
              if (args.data && 'recordId' in args.data && args.data.recordId != null) {
                args.data = { ...args.data, recordId: String(args.data.recordId) }
              }
              return query(args)
            },
          },
        },
      })
      // Part 1b — @explita/prisma-audit-log: emit AuditLog rows for included models.
      //
      // KNOWN LIMITATION — audit writes are NOT transactional. This extension writes its AuditLog rows
      // via the top-level client captured here, not via the interactive-transaction client. So when a
      // write happens inside `db.$transaction(async (tx) => …)`, the data write is atomic but its audit
      // row commits separately (own connection, outside the tx). Consequences:
      //   - if the transaction rolls back, the data is undone but the audit row stays → the log can
      //     record a change that never happened (e.g. a rolled-back contract create still logs a CREATE).
      //   - if an audit insert itself fails, the library swallows it (console.error) → a real change with
      //     no audit row.
      // Accepted for now: rollbacks are rare and the trail is treated as best-effort. Revisit (patch the
      // extension to be tx-aware, or write audit rows inside the tx) only if audit integrity becomes a
      // hard requirement.
      .$extends(
        auditLogExtension({
          includeModels: [...AUDITED_MODELS],
          // Part 2 — fill actor fields from ALS; empty when the write path did not wrap.
          getContext: () => {
            const ctx = getAuditContext()
            return {
              userId: ctx.userId ?? undefined,
              ipAddress: ctx.ipAddress ?? undefined,
              userAgent: ctx.userAgent ?? undefined,
              metadata: ctx.metadata ?? undefined,
            }
          },

          fieldFilters: auditFieldFilters,

          skip: ({ model, operation, args }) => {
            if (model === 'AuditLog') return true
            if (operation === 'update' && skipUpdateModels.has(model)) return true

            if (operation === 'update' || operation === 'updateMany') {
              const ignored = AUDIT_IGNORED_FIELDS[model as keyof typeof AUDIT_IGNORED_FIELDS]
              if (ignored) {
                const data = args?.data as Record<string, unknown> | undefined
                const keys = data ? Object.keys(data) : []
                if (
                  keys.length > 0 &&
                  keys.every((key) => (ignored as readonly string[]).includes(key))
                ) {
                  return true
                }
              }
            }
            return false
          },
          maskFields: [
            'password',
            'token',
            'accessToken',
            'refreshToken',
            'hashedToken',
            // idToken masks the OIDC JWT on Account. value is kept as a guard for Better Auth's
            // Verification.value (OAuth state incl. PKCE codeVerifier) in case that model is ever
            // re-added to AUDITED_MODELS.
            'value',
            'idToken',
          ],
        }),
      )
  )
}
