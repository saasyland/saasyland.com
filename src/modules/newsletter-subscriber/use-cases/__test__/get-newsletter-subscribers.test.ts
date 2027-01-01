import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

beforeEach(async () => {
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values(
    [...NEWSLETTER_SUBSCRIBER.STATUSES, NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED].map((status, index) => ({
      email: `reader${index}@example.test`,
      id: `reader-${index}`,
      status,
      unsubscribeToken: `token-${index}`.padEnd(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH, "0"),
    })),
  )
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getNewsletterSubscribers", () => {
  it("counts only the confirmed subscribers", async () => {
    await expect(executeQuery(newsletterSubscribersQuery)).resolves.toStrictEqual({ total: 2 })
  })

  it("answers zero before anyone confirms", async () => {
    await db.delete(newsletterSubscriber)

    await expect(executeQuery(newsletterSubscribersQuery)).resolves.toStrictEqual({ total: 0 })
  })

  it("rejects a caller who may not open the admin", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(newsletterSubscribersQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(newsletterSubscribersQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
