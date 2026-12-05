import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { type SQL, and, asc, count, desc, eq, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyContains, oneOf, withinDates } from "~/src/integrations/drizzle-orm/drizzle.search"

import { AUDIT_LOG_QUERY_KEYS } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { user } from "~/src/modules/user/user.schema"

const actor = alias(user, "actor")
const target = alias(user, "target")

const ACCOUNTS = {
  actorEmail: sql<string | null>`${actor.email}`.as("actor_email"),
  actorName: sql<string | null>`${actor.name}`.as("actor_name"),
  targetEmail: sql<string | null>`${target.email}`.as("target_email"),
  targetName: sql<string | null>`${target.name}`.as("target_name"),
}

const accountSchema = zod.object({ email: zod.string(), name: zod.string() })

const sortColumns = {
  action: auditLog.action,
  createdAt: auditLog.createdAt,
}

const ACTOR_TEXT = [auditLog.actorId, actor.name, actor.email]

const TARGET_TEXT = [auditLog.targetId, target.name, target.email]

const SEARCHED = [...ACTOR_TEXT, ...TARGET_TEXT, auditLog.banReason]

const matching = (search: string, filters: AuditLog["filters"]): SQL | undefined =>
  and(
    ...anyContains(SEARCHED, search),
    ...anyContains(ACTOR_TEXT, filters.actor),
    ...anyContains(TARGET_TEXT, filters.target),
    ...oneOf(auditLog.action, filters.action),
    ...withinDates(auditLog.createdAt, filters.createdAt),
  )

export const getAuditLog = createServerFn({ method: "GET" })
  .middleware([authorized({ auditLog: ["read"] })])
  .validator((input: AuditLog["getAuditLog"]) => auditLogZodSchemas.getAuditLog.parse(input))
  .handler(async ({ data }) => {
    const where = matching(data.search, data.filters)
    const [rows, totals] = await db.batch([
      db
        .select({
          ...ACCOUNTS,
          action: auditLog.action,
          actorId: auditLog.actorId,
          banExpiresAt: auditLog.banExpiresAt,
          banReason: auditLog.banReason,
          country: auditLog.country,
          createdAt: auditLog.createdAt,
          id: auditLog.id,
          role: auditLog.role,
          targetId: auditLog.targetId,
        })
        .from(auditLog)
        .leftJoin(actor, eq(actor.id, auditLog.actorId))
        .leftJoin(target, eq(target.id, auditLog.targetId))
        .where(where)
        .orderBy(...data.sorting.map((sort) => (sort.desc ? desc : asc)(sortColumns[sort.id])), desc(auditLog.createdAt), desc(auditLog.id))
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
          actor: accountSchema.safeParse({ email: actorEmail, name: actorName }).data,
          actorId,
          banExpiresAt,
          banReason,
          country,
          createdAt,
          id,
          role,
          target: accountSchema.safeParse({ email: targetEmail, name: targetName }).data,
          targetId,
        }),
      ),
      total: totals.reduce((sum, { total }) => sum + total, 0),
    }
  })

export const getAuditLogPageQuery = (input: AuditLog["getAuditLog"] = {}) =>
  queryOptions<Awaited<ReturnType<typeof getAuditLog>>>({
    queryFn: () => getAuditLog({ data: input }),
    queryKey: [...AUDIT_LOG_QUERY_KEYS.LIST, auditLogZodSchemas.getAuditLog.parse(input)],
  })

export const getAuditLogQuery = getAuditLogPageQuery()
