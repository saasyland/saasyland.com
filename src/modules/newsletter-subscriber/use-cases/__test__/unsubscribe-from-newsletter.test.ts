import { asc } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { unsubscribeFromNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"

import { executeMutation } from "~/src/lib/testing/lib/query"

const NOW = new Date("2026-11-13T12:00:00Z")
const TOKEN = "b".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)
const OTHER_TOKEN = "e".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

const SUBSCRIBED = { status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribedAt: null }

const storedStatuses = () =>
  db
    .select({ status: newsletterSubscriber.status, unsubscribedAt: newsletterSubscriber.unsubscribedAt })
    .from(newsletterSubscriber)
    .orderBy(asc(newsletterSubscriber.id))

beforeEach(async () => {
  vi.setSystemTime(NOW)
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values([
    { email: "ada@example.test", id: "ada", status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribeToken: TOKEN },
    { email: "grace@example.test", id: "grace", status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribeToken: OTHER_TOKEN },
  ])
})

describe("unsubscribeFromNewsletter", () => {
  it("unsubscribes the address the token belongs to, without a session", async () => {
    await expect(executeMutation({ options: unsubscribeFromNewsletterMutation, variables: { token: TOKEN } })).resolves.toStrictEqual({
      unsubscribed: true,
    })

    await expect(storedStatuses()).resolves.toStrictEqual([
      { status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, unsubscribedAt: NOW },
      SUBSCRIBED,
    ])
  })

  it("answers a token that matches nothing the same way and changes nothing", async () => {
    const unknown = "c".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

    await expect(executeMutation({ options: unsubscribeFromNewsletterMutation, variables: { token: unknown } })).resolves.toStrictEqual({
      unsubscribed: true,
    })

    await expect(storedStatuses()).resolves.toStrictEqual([SUBSCRIBED, SUBSCRIBED])
  })

  it("refuses a token of the wrong length", async () => {
    await expect(executeMutation({ options: unsubscribeFromNewsletterMutation, variables: { token: "short" } })).rejects.toThrow(
      ERROR_CODES.VALIDATION,
    )

    await expect(storedStatuses()).resolves.toStrictEqual([SUBSCRIBED, SUBSCRIBED])
  })
})
