import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import {
  NEWSLETTER_STATUS,
  NEWSLETTER_SUBSCRIBER_QUERY_KEYS,
  NEWSLETTER_TOKEN_LENGTH,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"

const NOW = new Date("2026-11-20T15:00:00.000Z")

const READERS: readonly (readonly [(typeof NEWSLETTER_STATUS)[keyof typeof NEWSLETTER_STATUS], Date | null])[] = [
  [NEWSLETTER_STATUS.SUBSCRIBED, new Date("2026-11-19T10:00:00.000Z")],
  [NEWSLETTER_STATUS.SUBSCRIBED, new Date("2026-11-01T10:00:00.000Z")],
  [NEWSLETTER_STATUS.SUBSCRIBED, new Date("2026-10-10T10:00:00.000Z")],
  [NEWSLETTER_STATUS.SUBSCRIBED, new Date("2026-06-10T10:00:00.000Z")],
  [NEWSLETTER_STATUS.UNSUBSCRIBED, new Date("2026-11-18T10:00:00.000Z")],
  [NEWSLETTER_STATUS.PENDING, null],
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
      unsubscribeToken: `token-${index}`.padEnd(NEWSLETTER_TOKEN_LENGTH, "0"),
    })),
  )
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("get-new-subscribers", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = newSubscribersQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()
    expect(queryKey.slice(0, NEWSLETTER_SUBSCRIBER_QUERY_KEYS.NEW_SUBSCRIBERS.length)).toStrictEqual(
      NEWSLETTER_SUBSCRIBER_QUERY_KEYS.NEW_SUBSCRIBERS,
    )
  })

  it("counts the readers who confirmed in the period and in the one before it and are still subscribed", async () => {
    await expect(executeQuery(newSubscribersQuery({ period: TIME_RANGE.LAST_30_DAYS }))).resolves.toStrictEqual({ current: 2, previous: 1 })
    await expect(executeQuery(newSubscribersQuery({ period: TIME_RANGE.LAST_7_DAYS }))).resolves.toStrictEqual({ current: 1, previous: 0 })
    await expect(executeQuery(newSubscribersQuery({ period: TIME_RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({ current: 3, previous: 1 })
  })

  it("reads the last 30 days by default and answers zero before anyone confirms", async () => {
    await expect(executeQuery(newSubscribersQuery())).resolves.toStrictEqual({ current: 2, previous: 1 })

    await db.delete(newsletterSubscriber)

    await expect(executeQuery(newSubscribersQuery())).resolves.toStrictEqual({ current: 0, previous: 0 })
  })

  it("rejects a caller without the permission to read the newsletter", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    await expect(executeQuery(newSubscribersQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(newSubscribersQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
