import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import {
  NEWSLETTER_SOURCE,
  NEWSLETTER_STATUS,
  NEWSLETTER_TOKEN_LENGTH,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { setNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/set-newsletter-subscription"

const SESSION = createAuthSessionFixture()
const NOW = new Date("2026-11-13T12:00:00Z")
const UNSUBSCRIBE_TOKEN = "b".repeat(NEWSLETTER_TOKEN_LENGTH)

const setSubscription = (isSubscribed: boolean) =>
  executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed, locale: "pl-PL" } })

const signInUnverified = (): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...SESSION, user: { ...SESSION.user, emailVerified: false } })
}

const addSessionAddress = async (values: Partial<typeof newsletterSubscriber.$inferInsert>): Promise<void> => {
  await db.insert(newsletterSubscriber).values({ email: SESSION.user.email, id: "session", unsubscribeToken: UNSUBSCRIBE_TOKEN, ...values })
}

beforeEach(async () => {
  vi.setSystemTime(NOW)
  await db.delete(newsletterSubscriber)
  signInAs()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("set-newsletter-subscription", () => {
  it("adds the session address to the list without a confirmation email", async () => {
    await expect(setSubscription(true)).resolves.toStrictEqual({ isSubscribed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      {
        confirmationToken: null,
        email: SESSION.user.email,
        locale: "pl-PL",
        source: NEWSLETTER_SOURCE.APP,
        status: NEWSLETTER_STATUS.SUBSCRIBED,
        subscribedAt: NOW,
        unsubscribedAt: null,
      },
    ])
  })

  it.each([
    {
      confirmationExpiresAt: NOW,
      confirmationToken: "d".repeat(NEWSLETTER_TOKEN_LENGTH),
      source: NEWSLETTER_SOURCE.BLOG,
      status: NEWSLETTER_STATUS.PENDING,
    },
    { source: NEWSLETTER_SOURCE.BLOG, status: NEWSLETTER_STATUS.UNSUBSCRIBED, unsubscribedAt: NOW },
  ])("subscribes an address that is $status, and keeps its source and unsubscribe link", async (values) => {
    await addSessionAddress(values)

    await expect(setSubscription(true)).resolves.toStrictEqual({ isSubscribed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      {
        confirmationExpiresAt: null,
        confirmationToken: null,
        locale: "pl-PL",
        source: NEWSLETTER_SOURCE.BLOG,
        status: NEWSLETTER_STATUS.SUBSCRIBED,
        unsubscribeToken: UNSUBSCRIBE_TOKEN,
        unsubscribedAt: null,
      },
    ])
  })

  it.each([
    { signIn: signInAs, visitor: "a confirmed" },
    { signIn: signInUnverified, visitor: "an unconfirmed" },
  ])("takes the address of $visitor account off the list", async ({ signIn }) => {
    await addSessionAddress({ status: NEWSLETTER_STATUS.SUBSCRIBED })
    signIn()

    await expect(setSubscription(false)).resolves.toStrictEqual({ isSubscribed: false })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      { status: NEWSLETTER_STATUS.UNSUBSCRIBED, unsubscribedAt: NOW },
    ])
  })

  it("refuses to add an address the account has not confirmed and stores nothing", async () => {
    signInUnverified()

    await expect(setSubscription(true)).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    await expect(db.select().from(newsletterSubscriber)).resolves.toStrictEqual([])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(setSubscription(true)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
