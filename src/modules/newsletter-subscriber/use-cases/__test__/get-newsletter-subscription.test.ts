import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { NEWSLETTER_STATUS, NEWSLETTER_TOKEN_LENGTH } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"

const SESSION_EMAIL = createAuthSessionFixture().user.email

beforeEach(async () => {
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values({
    email: "someone-else@example.test",
    id: "someone-else",
    status: NEWSLETTER_STATUS.SUBSCRIBED,
    unsubscribeToken: "e".repeat(NEWSLETTER_TOKEN_LENGTH),
  })
  signInAs()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-newsletter-subscription", () => {
  it.each([
    { isSubscribed: true, status: NEWSLETTER_STATUS.SUBSCRIBED },
    { isSubscribed: false, status: NEWSLETTER_STATUS.PENDING },
    { isSubscribed: false, status: NEWSLETTER_STATUS.UNSUBSCRIBED },
  ])("answers $isSubscribed when the session address is $status", async ({ isSubscribed, status }) => {
    await db
      .insert(newsletterSubscriber)
      .values({ email: SESSION_EMAIL, id: "session", status, unsubscribeToken: "b".repeat(NEWSLETTER_TOKEN_LENGTH) })

    await expect(executeQuery(getNewsletterSubscriptionQuery)).resolves.toStrictEqual({ isSubscribed })
  })

  it("answers false when the session address never signed up", async () => {
    await expect(executeQuery(getNewsletterSubscriptionQuery)).resolves.toStrictEqual({ isSubscribed: false })
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeQuery(getNewsletterSubscriptionQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
