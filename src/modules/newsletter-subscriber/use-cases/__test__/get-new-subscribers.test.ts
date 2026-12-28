import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const NOW = new Date("2026-11-20T15:00:00.000Z")

const READERS: readonly (readonly [(typeof NEWSLETTER_SUBSCRIBER.STATUS)[keyof typeof NEWSLETTER_SUBSCRIBER.STATUS], Date | null])[] = [
  [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, new Date("2026-11-19T10:00:00.000Z")],
  [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, new Date("2026-11-01T10:00:00.000Z")],
  [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, new Date("2026-10-10T10:00:00.000Z")],
  [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, new Date("2026-06-10T10:00:00.000Z")],
  [NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, new Date("2026-11-18T10:00:00.000Z")],
  [NEWSLETTER_SUBSCRIBER.STATUS.PENDING, null],
]

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values(
    READERS.map(([status, subscribedAt], index) => ({
      email: `reader${index}@example.test`,
      id: `reader-${index}`,
      status,
      subscribedAt,
      unsubscribeToken: `token-${index}`.padEnd(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH, "0"),
    })),
  )
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getNewSubscribers", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = newSubscribersQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, NEWSLETTER_SUBSCRIBER.QUERY_KEYS.NEW_SUBSCRIBERS.length)).toStrictEqual(
      NEWSLETTER_SUBSCRIBER.QUERY_KEYS.NEW_SUBSCRIBERS,
    )
  })

  it("counts the readers who confirmed in the period and in the one before it and are still subscribed", async () => {
    await expect(executeQuery(newSubscribersQuery({ period: TIME_SERIES.RANGE.LAST_30_DAYS }))).resolves.toStrictEqual({
      current: 2,
      previous: 1,
    })
    await expect(executeQuery(newSubscribersQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }))).resolves.toStrictEqual({
      current: 1,
      previous: 0,
    })
    await expect(executeQuery(newSubscribersQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({
      current: 3,
      previous: 1,
    })
  })

  it("reads the last 30 days by default and answers zero before anyone confirms", async () => {
    await expect(executeQuery(newSubscribersQuery())).resolves.toStrictEqual({ current: 2, previous: 1 })

    await db.delete(newsletterSubscriber)

    await expect(executeQuery(newSubscribersQuery())).resolves.toStrictEqual({ current: 0, previous: 0 })
  })

  it("rejects a caller without the permission to read the newsletter", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(newSubscribersQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(newSubscribersQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
