import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN = { email: "grace@example.test", id: "01900000-0000-7000-8000-00000000a001", name: "Grace Admin" }
const CUSTOMER = { email: "ada@example.test", id: "01900000-0000-7000-8000-00000000c001", name: "Ada Customer" }
const DELETED_ID = "01900000-0000-7000-8000-00000000d001"
const READ_AT = new Date("2026-12-13T09:00:00.000Z")

const BANNED = {
  action: AUDIT_LOG.ACTION.BAN,
  actorId: ADMIN.id,
  banExpiresAt: new Date("2026-12-01T10:00:00.000Z"),
  banReason: "Card testing",
  country: "DE",
  createdAt: new Date("2026-11-20T10:00:00.000Z"),
  id: "01900000-0000-7000-8000-0000000000e1",
  targetId: CUSTOMER.id,
} satisfies AuditLog["insert"]
const PROMOTED = {
  action: AUDIT_LOG.ACTION.SET_ROLE,
  actorId: ADMIN.id,
  createdAt: new Date("2026-11-21T10:00:00.000Z"),
  id: "01900000-0000-7000-8000-0000000000e2",
  role: AUTH.ROLE.ADMIN,
  targetId: CUSTOMER.id,
} satisfies AuditLog["insert"]
const DELETED = {
  action: AUDIT_LOG.ACTION.DELETE,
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
  signInAs({ id: ADMIN.id, role: AUTH.ROLE.ADMIN })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("getAuditLog", () => {
  it("returns the moment it read them, from which the dashboard counts how long ago each happened", async () => {
    vi.useFakeTimers({ now: READ_AT, toFake: ["Date"] })

    const { readAt } = await executeQuery(getAuditLogPageQuery())

    expect(readAt).toStrictEqual(READ_AT)
  })

  it("names an account whose address came from Google or GitHub and would not pass a form", async () => {
    const email = "sales&support@example.test"
    await db.update(user).set({ email }).where(eq(user.id, CUSTOMER.id))

    const { rows } = await executeQuery(getAuditLogPageQuery({ filters: { action: [AUDIT_LOG.ACTION.BAN] } }))

    expect(rows).toMatchObject([{ actor: { email: ADMIN.email }, target: { email, name: CUSTOMER.name } }])
  })

  it("lists every entry newest first with the accounts that still exist, the details and the country", async () => {
    const { rows, total } = await executeQuery(getAuditLogPageQuery())

    expect(total).toBe(3)
    expect(rows).toStrictEqual([
      {
        action: AUDIT_LOG.ACTION.DELETE,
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
        action: AUDIT_LOG.ACTION.SET_ROLE,
        actor: { email: ADMIN.email, name: ADMIN.name },
        actorId: ADMIN.id,
        banExpiresAt: null,
        banReason: null,
        country: null,
        createdAt: PROMOTED.createdAt,
        id: PROMOTED.id,
        role: AUTH.ROLE.ADMIN,
        target: { email: CUSTOMER.email, name: CUSTOMER.name },
        targetId: CUSTOMER.id,
      },
      {
        action: AUDIT_LOG.ACTION.BAN,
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
    await expect(idsOf({ filters: { action: [AUDIT_LOG.ACTION.BAN, AUDIT_LOG.ACTION.DELETE] } })).resolves.toStrictEqual([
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
    signInAs({ id: CUSTOMER.id, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(getAuditLogPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    signInAs({ id: CUSTOMER.id, role: AUTH.ROLE.EDITOR })

    await expect(executeQuery(getAuditLogPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
