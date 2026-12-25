import { createHash } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import {
  NEWSLETTER_EMAIL_PURPOSE,
  NEWSLETTER_STATUS,
  NEWSLETTER_TOKEN_LENGTH,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { confirmNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/confirm-newsletter-subscription"

import notificationMessages from "~/messages/en-US/emails.newsletter-notification-email.json"
import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"

const TOKEN = "d".repeat(NEWSLETTER_TOKEN_LENGTH)
const ADDRESS = "ada@example.com"
const SUBSCRIBER_ID = "01900000-0000-7000-8000-0000000000e1"
const NOW = new Date("2026-11-13T12:00:00Z")

const confirm = (token = TOKEN) => executeMutation({ options: confirmNewsletterSubscriptionMutation, variables: { token } })

beforeEach(async () => {
  vi.setSystemTime(NOW)
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values({
    confirmationExpiresAt: new Date(NOW.getTime() + MILLISECONDS_PER_MINUTE),
    confirmationToken: TOKEN,
    email: ADDRESS,
    id: SUBSCRIBER_ID,
    locale: "pl-PL",
    unsubscribeToken: "b".repeat(NEWSLETTER_TOKEN_LENGTH),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("confirm-newsletter-subscription", () => {
  it("subscribes the address and tells the owner once", async () => {
    await expect(confirm()).resolves.toStrictEqual({ confirmed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      {
        confirmationExpiresAt: null,
        confirmationToken: null,
        status: NEWSLETTER_STATUS.SUBSCRIBED,
        subscribedAt: NOW,
        unsubscribedAt: null,
      },
    ])
    expect(getSentEmails()).toStrictEqual([
      expect.objectContaining({
        from: NOTIFICATIONS_EMAIL,
        idempotencyKey: `${NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_NOTIFICATION}/${createHash("sha256").update(TOKEN).digest("hex")}`,
        to: [CONTACT_EMAIL],
      }),
    ])
  })

  it("writes the owner notification in the default language and names the language the subscriber chose", async () => {
    await confirm()

    const [notification] = getSentEmails(CONTACT_EMAIL)

    expect(notification?.subject).toBe(notificationMessages.subject)
    expect(notification?.html).toContain(`lang="${I18N.DEFAULT_LOCALE}"`)
    expect(notification?.html).toContain(`${ADDRESS} confirmed a subscription from the pl-PL landing page.`)
  })

  it("accepts a link only once", async () => {
    await confirm()

    await expect(confirm()).resolves.toStrictEqual({ confirmed: false })
    expect(getSentEmails()).toHaveLength(1)
  })

  it("refuses a link from the moment it expires", async () => {
    vi.setSystemTime(NOW.getTime() + MILLISECONDS_PER_MINUTE)

    await expect(confirm()).resolves.toStrictEqual({ confirmed: false })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([
      { confirmationToken: TOKEN, status: NEWSLETTER_STATUS.PENDING },
    ])
    expect(getSentEmails()).toStrictEqual([])
  })

  it("refuses a token that matches nothing and tells nobody", async () => {
    await expect(confirm("e".repeat(NEWSLETTER_TOKEN_LENGTH))).resolves.toStrictEqual({ confirmed: false })

    expect(getSentEmails()).toStrictEqual([])
  })

  it("keeps the confirmation when the owner notification fails, and logs it without the address", async () => {
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        { message: "failed", name: "application_error", statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR },
        { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
      ),
    )

    await expect(confirm()).resolves.toStrictEqual({ confirmed: true })

    await expect(db.select().from(newsletterSubscriber)).resolves.toMatchObject([{ status: NEWSLETTER_STATUS.SUBSCRIBED }])
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      { event: LOG_EVENT.NEWSLETTER.OWNER_NOTIFICATION, subscriberId: SUBSCRIBER_ID },
      expect.any(Error),
    )
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(ADDRESS)
  })

  it("refuses a token of the wrong length", async () => {
    await expect(confirm("short")).rejects.toThrow(ERROR_CODES.VALIDATION)
  })
})
