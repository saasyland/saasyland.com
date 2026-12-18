import { QueryClient } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { session } from "~/src/modules/session/session.schema"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { user } from "~/src/modules/user/user.schema"

const ADMIN_USER_ID = "01900000-0000-7000-8000-000000000001"
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_TARGET_USER_ID = "01900000-0000-7000-8000-000000000004"
const DAY_MS = 86_400_000
const NOW = Date.now()

const createSessionRow = ({
  id,
  overrides = {},
}: {
  readonly id: string
  readonly overrides?: Partial<typeof session.$inferInsert>
}): typeof session.$inferInsert => ({
  createdAt: new Date(NOW - DAY_MS),
  expiresAt: new Date(NOW + DAY_MS),
  id,
  token: `${id}-token`,
  updatedAt: new Date(NOW - DAY_MS),
  userId: TARGET_USER_ID,
  ...overrides,
})

const signInAs = (role: string): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId: ADMIN_USER_ID }))
}

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([
    { email: "admin-sessions@example.test", id: ADMIN_USER_ID, name: "Admin" },
    { email: "target-sessions@example.test", id: TARGET_USER_ID, name: "Target" },
    { email: "other-target-sessions@example.test", id: OTHER_TARGET_USER_ID, name: "Other target" },
  ])
})
afterEach(() => vi.restoreAllMocks())

describe("list-user-sessions", () => {
  it("lists the user's live sessions newest first without their tokens when the caller is an admin", async () => {
    const older = createSessionRow({ id: "older", overrides: { country: "PL", ipAddress: "192.0.2.1", userAgent: "Firefox" } })
    const impersonated = createSessionRow({
      id: "impersonated",
      overrides: { createdAt: new Date(NOW - 60_000), impersonatedBy: ADMIN_USER_ID },
    })
    await db
      .insert(session)
      .values([
        older,
        impersonated,
        createSessionRow({ id: "expired", overrides: { createdAt: new Date(NOW - 1000), expiresAt: new Date(NOW - 1000) } }),
        createSessionRow({ id: "someone-else", overrides: { userId: OTHER_TARGET_USER_ID } }),
      ])
    signInAs(ROLE_CODES.ADMIN)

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
    signInAs(ROLE_CODES.ADMIN)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })

    await expect(queryClient.query(listUserSessionsQuery({ userId: TARGET_USER_ID }))).resolves.toEqual([])
    await expect(queryClient.query(listUserSessionsQuery({ userId: OTHER_TARGET_USER_ID }))).resolves.toMatchObject([
      { id: "other-target" },
    ])
    await db.insert(session).values([createSessionRow({ id: "arrived-later" })])
    await expect(queryClient.query(listUserSessionsQuery({ userId: TARGET_USER_ID }))).resolves.toEqual([])

    expect(queryClient.getQueryData(listUserSessionsQuery({ userId: OTHER_TARGET_USER_ID }).queryKey)).toMatchObject([
      { id: "other-target" },
    ])
  })

  it.each([ROLE_CODES.CUSTOMER, ROLE_CODES.EDITOR])("returns a domain error when the caller's role is %s", async (role) => {
    signInAs(role)

    await expect(executeQuery(listUserSessionsQuery({ userId: TARGET_USER_ID }))).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
