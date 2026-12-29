import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import { getUserStatus } from "~/src/modules/user/user.utils"

import { insertEach } from "~/src/lib/testing/lib/d1"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const READ_AT = new Date("2026-12-13T09:00:00.000Z")

const idsOf = async (input: User["getUsers"]): Promise<string[]> => {
  const { rows } = await executeQuery(getUsersPageQuery(input))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await db.delete(user)
  await insertEach({
    rows: Array.from({ length: 12 }, (_, index) => ({
      createdAt: new Date("2026-09-24T12:00:00Z"),
      email: `member${index}@example.test`,
      emailVerified: index % 2 === 0,
      id: `row-${String(index).padStart(2, "0")}`,
      name: `Member ${String(index).padStart(2, "0")}`,
    })),
    table: user,
  })
  signInAs({ role: AUTH.ROLE.ADMIN })
})

afterEach(() => {
  vi.useRealTimers()
})

describe("getUsers", () => {
  it("returns the moment it read them, from which the dashboard counts how long ago each joined", async () => {
    vi.useFakeTimers({ now: READ_AT, toFake: ["Date"] })

    const { readAt } = await executeQuery(getUsersPageQuery())

    expect(readAt).toStrictEqual(READ_AT)
  })

  it("lists users for admins", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    const result = await executeQuery(getUsersPageQuery())

    expect(result.rows.map((row) => row.id)).toStrictEqual([
      "row-11",
      "row-10",
      "row-09",
      "row-08",
      "row-07",
      "row-06",
      "row-05",
      "row-04",
      "row-03",
      "row-02",
    ])
    expect(result.total).toBe(12)

    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("rejects when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(getUsersPageQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects an editor", async () => {
    signInAs({ role: AUTH.ROLE.EDITOR })

    await expect(executeQuery(getUsersPageQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects when the caller is signed out", async () => {
    signOut()

    await expect(executeQuery(getUsersPageQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })

  it("returns the remaining page and keeps the database total", async () => {
    const result = await executeQuery(getUsersPageQuery({ pageIndex: 1 }))

    expect(result.rows.map((row) => row.id)).toStrictEqual(["row-01", "row-00"])
    expect(result.total).toBe(12)
  })

  it("returns an empty page for an empty table", async () => {
    await db.delete(user)
    const result = await executeQuery(getUsersPageQuery())

    expect(result).toMatchObject({ rows: [], total: 0 })
  })

  it.each([
    { desc: false, names: ["Member 02", "Member 03"] },
    { desc: true, names: ["Member 09", "Member 08"] },
  ])("sorts across pages, not just within the current page (descending: $desc)", async ({ desc, names }) => {
    const result = await executeQuery(getUsersPageQuery({ pageIndex: 1, pageSize: 2, sorting: [{ desc, id: "user" }] }))

    expect(result.rows.map((row) => row.name)).toStrictEqual(names)
    expect(result.pendingVerification).toBe(6)
  })

  it("sorts by the status the table shows, from active through banned to pending", async () => {
    await db.update(user).set({ banned: true }).where(eq(user.id, "row-11"))

    const result = await executeQuery(getUsersPageQuery({ pageSize: 12, sorting: [{ desc: false, id: "status" }] }))

    expect(result.rows.map(getUserStatus)).toStrictEqual([
      ...Array.from({ length: 6 }, () => USER.STATUS.ACTIVE),
      USER.STATUS.BANNED,
      ...Array.from({ length: 5 }, () => USER.STATUS.PENDING),
    ])
  })

  it("searches names and emails and filters by every column the grid offers", async () => {
    await db
      .update(user)
      .set({ banned: true, role: AUTH.ROLE.ADMIN, timezone: "Europe/Warsaw", twoFactorEnabled: true })
      .where(eq(user.id, "row-11"))
    await db
      .update(user)
      .set({ createdAt: new Date("2026-11-01T12:00:00Z"), updatedAt: new Date("2026-11-02T12:00:00Z") })
      .where(eq(user.id, "row-03"))
    const november = new Date("2026-10-31T00:00:00Z").getTime()

    await expect(idsOf({ search: "member 1" })).resolves.toStrictEqual(["row-11", "row-10"])
    await expect(idsOf({ filters: { user: "member0@" } })).resolves.toStrictEqual(["row-00"])
    await expect(idsOf({ filters: { role: [AUTH.ROLE.ADMIN] } })).resolves.toStrictEqual(["row-11"])
    await expect(idsOf({ filters: { status: [USER.STATUS.BANNED] } })).resolves.toStrictEqual(["row-11"])
    await expect(idsOf({ filters: { status: [USER.STATUS.PENDING] } })).resolves.toStrictEqual([
      "row-03",
      "row-09",
      "row-07",
      "row-05",
      "row-01",
    ])
    await expect(idsOf({ filters: { emailVerified: PAGINATION.FLAG_FILTER.YES, user: "member1" } })).resolves.toStrictEqual(["row-10"])
    await expect(idsOf({ filters: { twoFactorEnabled: PAGINATION.FLAG_FILTER.YES } })).resolves.toStrictEqual(["row-11"])
    await expect(idsOf({ filters: { timezone: ["Europe/Warsaw"] } })).resolves.toStrictEqual(["row-11"])
    await expect(idsOf({ filters: { createdAt: { from: november } } })).resolves.toStrictEqual(["row-03"])
    await expect(
      idsOf({ filters: { updatedAt: { from: november, to: new Date("2026-11-03T00:00:00Z").getTime() } } }),
    ).resolves.toStrictEqual(["row-03"])

    const filtered = await executeQuery(getUsersPageQuery({ filters: { emailVerified: PAGINATION.FLAG_FILTER.NO } }))

    expect(filtered.total).toBe(6)
    expect(filtered.pendingVerification).toBe(5)
  })

  it("filters by every role, status and time zone at once", async () => {
    const everyone = await idsOf({ pageSize: PAGINATION.PAGE_SIZE.MAX })

    await expect(
      idsOf({
        filters: { role: [...AUTH.ROLES], status: [...USER.STATUSES], timezone: TIMEZONES.map(({ iana }) => iana) },
        pageSize: PAGINATION.PAGE_SIZE.MAX,
      }),
    ).resolves.toStrictEqual(everyone)
  })

  it("rejects unsupported sort columns from table state", () => {
    expect(() => getUsersPageQuery({ sorting: [{ desc: false, id: "password" }] })).toThrow(zod.ZodError)
  })
})
