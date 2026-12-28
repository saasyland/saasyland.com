import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const NOW = new Date("2026-11-20T15:00:00.000Z")

const SIGNUPS = [
  "2026-11-20T08:00:00.000Z",
  "2026-11-20T09:00:00.000Z",
  "2026-11-14T00:00:00.000Z",
  "2026-11-13T23:59:59.999Z",
  "2026-06-02T12:00:00.000Z",
  "2025-11-30T12:00:00.000Z",
]

const valueOn = ({
  points,
  start,
}: {
  readonly points: readonly { readonly start: string; readonly value: number }[]
  readonly start: string
}): number | undefined => points.find((point) => point.start === start)?.value

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await db.delete(user)
  await db.insert(user).values(
    SIGNUPS.map((createdAt, index) => ({
      createdAt: new Date(createdAt),
      email: `signup${index}@example.test`,
      id: `signup-${index}`,
      name: "Signup",
    })),
  )
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getUserSignups", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = userSignupsQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, USER.QUERY_KEYS.SIGNUPS.length)).toStrictEqual(USER.QUERY_KEYS.SIGNUPS)
  })

  it("counts the accounts created on each of the last 7 UTC days and on the 7 before them", async () => {
    const { bucket, points, previous, total } = await executeQuery(userSignupsQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }))

    expect(bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(total).toBe(3)
    expect(points.map(({ value }) => value)).toStrictEqual([1, 0, 0, 0, 0, 0, 2])
    expect(points[0]?.start).toBe("2026-11-14")
    expect(previous.total).toBe(1)
    expect(previous.points.map(({ value }) => value)).toStrictEqual([0, 0, 0, 0, 0, 0, 1])
    expect(previous.points[0]?.start).toBe("2026-11-07")
  })

  it("counts the last 30 days by default", async () => {
    const { points, previous, total } = await executeQuery(userSignupsQuery())

    expect(total).toBe(4)
    expect(points).toHaveLength(30)
    expect(valueOn({ points, start: "2026-11-13" })).toBe(1)
    expect(previous.total).toBe(0)
  })

  it("counts the last 90 UTC days and the 90 before them, and leaves out older accounts", async () => {
    const { bucket, points, previous, total } = await executeQuery(userSignupsQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }))

    expect(bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(points).toHaveLength(90)
    expect(total).toBe(4)
    expect(previous.total).toBe(1)
    expect(valueOn({ points: previous.points, start: "2026-06-02" })).toBe(1)
  })

  it("answers zero when nobody signed up in either period", async () => {
    await db.delete(user)

    const { points, previous, total } = await executeQuery(userSignupsQuery())

    expect(total).toBe(0)
    expect(previous.total).toBe(0)
    expect(new Set(points.map(({ value }) => value))).toStrictEqual(new Set([0]))
  })

  it("rejects a caller without the permission to list users", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(userSignupsQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(userSignupsQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
