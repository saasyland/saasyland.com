import { QueryClient } from "@tanstack/react-query"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN_USER_ID = "01900000-0000-7000-8000-000000000001"
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_TARGET_USER_ID = "01900000-0000-7000-8000-000000000004"
const NOW = Date.now()

const createSessionRow = ({
  id,
  overrides = {},
}: {
  readonly id: string
  readonly overrides?: Partial<Session["insert"]>
}): Session["insert"] => ({
  createdAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY),
  expiresAt: new Date(NOW + TIME.MILLISECONDS_PER_DAY),
  id,
  token: `${id}-token`,
  updatedAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY),
  userId: TARGET_USER_ID,
  ...overrides,
})

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([
    { email: "admin-sessions@example.test", id: ADMIN_USER_ID, name: "Admin" },
    { email: "target-sessions@example.test", id: TARGET_USER_ID, name: "Target" },
    { email: "other-target-sessions@example.test", id: OTHER_TARGET_USER_ID, name: "Other target" },
  ])
})

describe("listUserSessions", () => {
  it("lists the user's live sessions newest first without their tokens when the caller is an admin", async () => {
    const older = createSessionRow({ id: "older", overrides: { country: "PL", ipAddress: "192.0.2.1", userAgent: "Firefox" } })
    const impersonated = createSessionRow({
      id: "impersonated",
      overrides: { createdAt: new Date(NOW - TIME.MILLISECONDS_PER_MINUTE), impersonatedBy: ADMIN_USER_ID },
    })
    await db.insert(session).values([
      older,
      impersonated,
      createSessionRow({
        id: "expired",
        overrides: { createdAt: new Date(NOW - TIME.MILLISECONDS_PER_SECOND), expiresAt: new Date(NOW - TIME.MILLISECONDS_PER_SECOND) },
      }),
      createSessionRow({ id: "someone-else", overrides: { userId: OTHER_TARGET_USER_ID } }),
    ])
    signInAs({ id: ADMIN_USER_ID, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(listUserSessionsQuery({ userId: TARGET_USER_ID }))).resolves.toStrictEqual([
      {
        country: null,
        createdAt: impersonated.createdAt,
        expiresAt: impersonated.expiresAt,
        id: "impersonated",
        impersonatedBy: ADMIN_USER_ID,
        ipAddress: null,
        updatedAt: impersonated.updatedAt,
        userAgent: null,
        userId: TARGET_USER_ID,
      },
      {
        country: "PL",
        createdAt: older.createdAt,
        expiresAt: older.expiresAt,
        id: "older",
        impersonatedBy: null,
        ipAddress: "192.0.2.1",
        updatedAt: older.updatedAt,
        userAgent: "Firefox",
        userId: TARGET_USER_ID,
      },
    ])
  })

  it("isolates target users in one cache and reuses a fresh result for the same user", async () => {
    await db.insert(session).values([createSessionRow({ id: "other-target", overrides: { userId: OTHER_TARGET_USER_ID } })])
    signInAs({ id: ADMIN_USER_ID, role: AUTH.ROLE.ADMIN })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })

    await expect(queryClient.query(listUserSessionsQuery({ userId: TARGET_USER_ID }))).resolves.toStrictEqual([])
    await expect(queryClient.query(listUserSessionsQuery({ userId: OTHER_TARGET_USER_ID }))).resolves.toMatchObject([
      { id: "other-target" },
    ])

    await db.insert(session).values([createSessionRow({ id: "arrived-later" })])

    await expect(queryClient.query(listUserSessionsQuery({ userId: TARGET_USER_ID }))).resolves.toStrictEqual([])

    expect(queryClient.getQueryData(listUserSessionsQuery({ userId: OTHER_TARGET_USER_ID }).queryKey)).toMatchObject([
      { id: "other-target" },
    ])
  })

  it.each([AUTH.ROLE.CUSTOMER, AUTH.ROLE.EDITOR])("returns a domain error when the caller's role is %s", async (role) => {
    signInAs({ id: ADMIN_USER_ID, role })

    await expect(executeQuery(listUserSessionsQuery({ userId: TARGET_USER_ID }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
