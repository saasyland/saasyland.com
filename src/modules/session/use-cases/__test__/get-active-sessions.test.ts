import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { MILLISECONDS_PER_DAY, MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { session } from "~/src/modules/session/session.schema"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "01900000-0000-7000-8000-000000000001"
const OTHER_USER_ID = "01900000-0000-7000-8000-000000000002"
const NOW = Date.now()

const createSessionRow = ({
  id,
  overrides = {},
}: {
  readonly id: string
  readonly overrides?: Partial<typeof session.$inferInsert>
}): typeof session.$inferInsert => ({
  createdAt: new Date(NOW - MILLISECONDS_PER_DAY),
  expiresAt: new Date(NOW + MILLISECONDS_PER_DAY),
  id,
  token: `${id}-token`,
  updatedAt: new Date(NOW - MILLISECONDS_PER_DAY),
  userId: USER_ID,
  ...overrides,
})

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([
    { email: "sessions@example.test", id: USER_ID, name: "Owner" },
    { email: "other-sessions@example.test", id: OTHER_USER_ID, name: "Other" },
  ])
})

afterEach(() => vi.restoreAllMocks())

describe("get-active-sessions", () => {
  it("lists the caller's live sessions newest first, including sign-ins older than a day, without tokens", async () => {
    const signedInLongAgo = createSessionRow({
      id: "long-ago",
      overrides: {
        country: "PL",
        createdAt: new Date(NOW - 3 * MILLISECONDS_PER_DAY),
        ipAddress: "192.0.2.1",
        userAgent: "Firefox",
      },
    })
    await db
      .insert(session)
      .values([
        signedInLongAgo,
        createSessionRow({ id: "recent", overrides: { createdAt: new Date(NOW - MILLISECONDS_PER_MINUTE) } }),
        createSessionRow({ id: "expired", overrides: { expiresAt: new Date(NOW - MILLISECONDS_PER_SECOND) } }),
        createSessionRow({ id: "impersonated", overrides: { impersonatedBy: OTHER_USER_ID } }),
        createSessionRow({ id: "someone-else", overrides: { userId: OTHER_USER_ID } }),
      ])
    signInAs({ userId: USER_ID })

    const sessions = await executeQuery(getActiveSessionsQuery)

    expect(sessions.map(({ id }) => id)).toStrictEqual(["recent", "long-ago"])
    expect(sessions.find(({ id }) => id === "long-ago")).toStrictEqual({
      country: "PL",
      createdAt: signedInLongAgo.createdAt,
      expiresAt: signedInLongAgo.expiresAt,
      id: "long-ago",
      ipAddress: "192.0.2.1",
      updatedAt: signedInLongAgo.updatedAt,
      userAgent: "Firefox",
    })
  })

  it("rejects when the caller is signed out", async () => {
    signOut()

    await expect(executeQuery(getActiveSessionsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
