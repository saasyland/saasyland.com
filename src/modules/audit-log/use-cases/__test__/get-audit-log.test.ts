import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { user } from "~/src/modules/user/user.schema"

const ADMIN = { email: "grace@example.test", id: "01900000-0000-7000-8000-00000000a001", name: "Grace Admin" }
const CUSTOMER = { email: "ada@example.test", id: "01900000-0000-7000-8000-00000000c001", name: "Ada Customer" }
const DELETED_ID = "01900000-0000-7000-8000-00000000d001"

const BANNED = {
  action: AUDIT_LOG_ACTION.BAN,
  actorId: ADMIN.id,
  banExpiresAt: new Date("2026-12-01T10:00:00.000Z"),
  banReason: "Card testing",
  country: "DE",
  createdAt: new Date("2026-11-20T10:00:00.000Z"),
  id: "01900000-0000-7000-8000-0000000000e1",
  targetId: CUSTOMER.id,
} satisfies AuditLog["insert"]
const PROMOTED = {
  action: AUDIT_LOG_ACTION.SET_ROLE,
  actorId: ADMIN.id,
  createdAt: new Date("2026-11-21T10:00:00.000Z"),
  id: "01900000-0000-7000-8000-0000000000e2",
  role: ROLE_CODES.ADMIN,
  targetId: CUSTOMER.id,
} satisfies AuditLog["insert"]
const DELETED = {
  action: AUDIT_LOG_ACTION.DELETE,
  actorId: DELETED_ID,
  createdAt: new Date("2026-11-22T10:00:00.000Z"),
  id: "01900000-0000-7000-8000-0000000000e3",
  targetId: DELETED_ID,
} satisfies AuditLog["insert"]

const idsOf = async (input: AuditLog["getAuditLog"]): Promise<string[]> => {
  const { rows } = await executeQuery(getAuditLogPageQuery(input))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(user)
  await db.insert(user).values([ADMIN, CUSTOMER])
  await db.insert(auditLog).values([BANNED, PROMOTED, DELETED])
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: ADMIN.id }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-audit-log", () => {
  it("lists every entry newest first with the accounts that still exist, the details and the country", async () => {
    const { rows, total } = await executeQuery(getAuditLogPageQuery())

    expect(total).toBe(3)
    expect(rows).toStrictEqual([
      {
        action: AUDIT_LOG_ACTION.DELETE,
        actor: undefined,
        actorId: DELETED_ID,
        banExpiresAt: null,
        banReason: null,
        country: null,
        createdAt: DELETED.createdAt,
        id: DELETED.id,
        role: null,
        target: undefined,
        targetId: DELETED_ID,
      },
      {
        action: AUDIT_LOG_ACTION.SET_ROLE,
        actor: { email: ADMIN.email, name: ADMIN.name },
        actorId: ADMIN.id,
        banExpiresAt: null,
        banReason: null,
        country: null,
        createdAt: PROMOTED.createdAt,
        id: PROMOTED.id,
        role: ROLE_CODES.ADMIN,
        target: { email: CUSTOMER.email, name: CUSTOMER.name },
        targetId: CUSTOMER.id,
      },
      {
        action: AUDIT_LOG_ACTION.BAN,
        actor: { email: ADMIN.email, name: ADMIN.name },
        actorId: ADMIN.id,
        banExpiresAt: BANNED.banExpiresAt,
        banReason: BANNED.banReason,
        country: "DE",
        createdAt: BANNED.createdAt,
        id: BANNED.id,
        role: null,
        target: { email: CUSTOMER.email, name: CUSTOMER.name },
        targetId: CUSTOMER.id,
      },
    ])
  })

  it("filters by action, actor, target and time, searches every text, sorts and pages on the server", async () => {
    await expect(idsOf({ filters: { action: [AUDIT_LOG_ACTION.BAN, AUDIT_LOG_ACTION.DELETE] } })).resolves.toStrictEqual([
      DELETED.id,
      BANNED.id,
    ])
    await expect(idsOf({ filters: { actor: "grace" } })).resolves.toStrictEqual([PROMOTED.id, BANNED.id])
    await expect(idsOf({ filters: { target: DELETED_ID } })).resolves.toStrictEqual([DELETED.id])
    await expect(
      idsOf({ filters: { createdAt: { from: PROMOTED.createdAt.getTime(), to: DELETED.createdAt.getTime() - 1 } } }),
    ).resolves.toStrictEqual([PROMOTED.id])
    await expect(idsOf({ search: "card testing" })).resolves.toStrictEqual([BANNED.id])
    await expect(idsOf({ search: "ada@" })).resolves.toStrictEqual([PROMOTED.id, BANNED.id])
    await expect(idsOf({ sorting: [{ desc: false, id: "action" }] })).resolves.toStrictEqual([BANNED.id, DELETED.id, PROMOTED.id])
    await expect(idsOf({ sorting: [{ desc: false, id: "createdAt" }] })).resolves.toStrictEqual([BANNED.id, PROMOTED.id, DELETED.id])
    await expect(idsOf({ sorting: [{ desc: true, id: "action" }] })).resolves.toStrictEqual([PROMOTED.id, DELETED.id, BANNED.id])
    await expect(idsOf({ pageIndex: 1, pageSize: 2 })).resolves.toStrictEqual([BANNED.id])
  })

  it("refuses an account without the audit log permission", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: CUSTOMER.id }))

    await expect(executeQuery(getAuditLogPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.EDITOR, userId: CUSTOMER.id }))

    await expect(executeQuery(getAuditLogPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
