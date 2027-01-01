import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SEARCH } from "~/src/modules/_core/constants/search"
import { usersSearchQuery } from "~/src/modules/user/use-cases/search-users"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

import { ROUTES } from "~/src/routes"

const ADMIN_ID = "01900000-0000-7000-8000-000000000061"
const ADA = { email: "ada.lovelace@example.test", id: "01900000-0000-7000-8000-000000000062", name: "Ada Lovelace" }
const GRACE = { email: "grace@navy.example.test", id: "01900000-0000-7000-8000-000000000063", name: "Grace Hopper" }
const MANY = Array.from({ length: SEARCH.HITS_LIMIT + 2 }, (_, index) => ({
  createdAt: new Date(Date.UTC(2026, 0, index + 1)),
  email: `member${index}@crowd.example.test`,
  id: `01900000-0000-7000-8000-0000000001${String(index).padStart(2, "0")}`,
  name: `Member ${index}`,
}))

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([ADA, GRACE, ...MANY])
})

describe("searchUsers", () => {
  it("finds users by any part of their name or email, ignoring case, and links each to its profile", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(usersSearchQuery({ text: "LOVE" }))).resolves.toStrictEqual([
      { detail: ADA.email, id: ADA.id, title: ADA.name, to: `${ROUTES.ADMIN.USERS.INDEX}/${ADA.id}` },
    ])
    await expect(executeQuery(usersSearchQuery({ text: "navy" }))).resolves.toStrictEqual([
      { detail: GRACE.email, id: GRACE.id, title: GRACE.name, to: `${ROUTES.ADMIN.USERS.INDEX}/${GRACE.id}` },
    ])
  })

  it("returns at most a handful of matches, the newest accounts first", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    const hits = await executeQuery(usersSearchQuery({ text: "crowd" }))

    expect(hits.map(({ id }) => id)).toStrictEqual(
      MANY.toReversed()
        .slice(0, SEARCH.HITS_LIMIT)
        .map(({ id }) => id),
    )
  })

  it("waits for two letters before it searches", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    expect(usersSearchQuery({ text: " a " }).enabled).toBe(false)
    expect(usersSearchQuery({ text: "ad" }).enabled).toBe(true)
    await expect(executeQuery(usersSearchQuery({ text: "a" }))).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
  })

  it("refuses a caller who may not list users", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(usersSearchQuery({ text: "ada" }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
