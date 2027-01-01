import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { setNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/set-newsletter-subscription"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const SESSION = createAuthSessionFixture()
const NOW = new Date("2026-11-13T12:00:00Z")
const UNSUBSCRIBE_TOKEN = "b".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

const setSubscription = (isSubscribed: boolean) =>
  executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed, locale: I18N.SUPPORTED_LOCALE.PL_PL } })

const addSessionAddress = async (values: Partial<NewsletterSubscriber["insert"]>): Promise<void> => {
  await db.insert(newsletterSubscriber).values({ email: SESSION.user.email, id: "session", unsubscribeToken: UNSUBSCRIBE_TOKEN, ...values })
}

beforeEach(async () => {
  vi.setSystemTime(NOW)
  await db.delete(newsletterSubscriber)
  signInAs()
})

describe("setNewsletterSubscription", () => {
  it("adds the session address to the list without a confirmation email", async () => {
    await expect(setSubscription(true)).resolves.toStrictEqual({ isSubscribed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      {
        confirmationToken: null,
        email: SESSION.user.email,
        locale: I18N.SUPPORTED_LOCALE.PL_PL,
        source: NEWSLETTER_SUBSCRIBER.SOURCE.APP,
        status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
        subscribedAt: NOW,
        unsubscribedAt: null,
      },
    ])
  })

  it.each([
    {
      confirmationExpiresAt: NOW,
      confirmationToken: "d".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH),
      source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG,
      status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING,
    },
    { source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG, status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, unsubscribedAt: NOW },
  ])("subscribes an address that is $status, and keeps its source and unsubscribe link", async (values) => {
    await addSessionAddress(values)

    await expect(setSubscription(true)).resolves.toStrictEqual({ isSubscribed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      {
        confirmationExpiresAt: null,
        confirmationToken: null,
        locale: I18N.SUPPORTED_LOCALE.PL_PL,
        source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG,
        status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
        unsubscribeToken: UNSUBSCRIBE_TOKEN,
        unsubscribedAt: null,
      },
    ])
  })

  it.each([true, false])("takes the account's address off the list, its email confirmed: %s", async (emailVerified) => {
    await addSessionAddress({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED })
    signInAs({ emailVerified })

    await expect(setSubscription(false)).resolves.toStrictEqual({ isSubscribed: false })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      { status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, unsubscribedAt: NOW },
    ])
  })

  it("refuses to add an address the account has not confirmed and stores nothing", async () => {
    signInAs({ emailVerified: false })

    await expect(setSubscription(true)).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)

    await expect(db.select().from(newsletterSubscriber)).resolves.toStrictEqual([])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(setSubscription(true)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })
})
