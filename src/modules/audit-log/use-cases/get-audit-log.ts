import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, count, desc, eq, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, oneOf, sortedBy, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { HTTP } from "~/src/modules/_core/constants/http"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { user } from "~/src/modules/user/user.schema"

import { totalOf } from "~/src/lib/collections/total"

const sortColumns = {
  action: auditLog.action,
  createdAt: auditLog.createdAt,
}

export const getAuditLog = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ auditLog: ["read"] })])
  .validator((input: AuditLog["getAuditLog"]) => auditLogZodSchemas.getAuditLog.parse(input))
  .handler(async ({ data }) => {
    const actor = alias(user, "actor")
    const target = alias(user, "target")
    const actorText = [auditLog.actorId, actor.name, actor.email]
    const targetText = [auditLog.targetId, target.name, target.email]
    const where = and(
      ...anyContains({ columns: [...actorText, ...targetText, auditLog.banReason], text: data.search }),
      ...anyContains({ columns: actorText, text: data.filters.actor }),
      ...anyContains({ columns: targetText, text: data.filters.target }),
      ...oneOf({ column: auditLog.action, values: data.filters.action }),
      ...withinDates({ expression: auditLog.createdAt, range: data.filters.createdAt }),
    )
    const [rows, totals] = await db.batch([
      db
        .select({
          action: auditLog.action,
          actorEmail: sql<string | null>`${actor.email}`.as("actor_email"),
          actorId: auditLog.actorId,
          actorName: sql<string | null>`${actor.name}`.as("actor_name"),
          banExpiresAt: auditLog.banExpiresAt,
          banReason: auditLog.banReason,
          country: auditLog.country,
          createdAt: auditLog.createdAt,
          id: auditLog.id,
          role: auditLog.role,
          targetEmail: sql<string | null>`${target.email}`.as("target_email"),
          targetId: auditLog.targetId,
          targetName: sql<string | null>`${target.name}`.as("target_name"),
        })
        .from(auditLog)
        .leftJoin(actor, eq(actor.id, auditLog.actorId))
        .leftJoin(target, eq(target.id, auditLog.targetId))
        .where(where)
        .orderBy(...sortedBy({ columns: sortColumns, sorting: data.sorting }), desc(auditLog.createdAt), desc(auditLog.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db
        .select({ total: count() })
        .from(auditLog)
        .leftJoin(actor, eq(actor.id, auditLog.actorId))
        .leftJoin(target, eq(target.id, auditLog.targetId))
        .where(where),
    ])

    return {
      readAt: new Date(),
      rows: rows.map(
        ({
          action,
          actorEmail,
          actorId,
          actorName,
          banExpiresAt,
          banReason,
          country,
          createdAt,
          id,
          role,
          targetEmail,
          targetId,
          targetName,
        }) => ({
          action,
          actor: auditLogZodSchemas.account.safeParse({ email: actorEmail, name: actorName }).data,
          actorId,
          banExpiresAt,
          banReason,
          country,
          createdAt,
          id,
          role,
          target: auditLogZodSchemas.account.safeParse({ email: targetEmail, name: targetName }).data,
          targetId,
        }),
      ),
      total: totalOf({ rows: totals, value: ({ total }) => total }),
    }
  })

export const auditLogPageQuery = (input: AuditLog["getAuditLog"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getAuditLog>>>({
    queryFn: ({ signal }) => getAuditLog({ data: input, signal }),
    queryKey: [...AUDIT_LOG.QUERY_KEYS.LIST, auditLogZodSchemas.getAuditLog.parse(input)],
  })
