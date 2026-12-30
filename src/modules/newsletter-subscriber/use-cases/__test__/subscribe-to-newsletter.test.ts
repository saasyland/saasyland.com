import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { subscribeToNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/subscribe-to-newsletter"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { APP_PREVIEW_DOMAIN, APP_URL } from "~/src/presentation/branding"

const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex")

const HEADERS = new Headers()

const SUBSCRIBER = "Ada@Example.com"
const ADDRESS = "ada@example.com"

beforeEach(async () => {
  await db.delete(newsletterSubscriber)
})

const readSubscriber = async () => {
  const rows = await db.select().from(newsletterSubscriber).limit(1)

  return rows[0]
}

const confirmationTokenOf = (row: Awaited<ReturnType<typeof readSubscriber>>): string =>
  testingZodSchemas.pendingSubscriber.parse(row).confirmationToken

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), () => ({
  getRequest: vi.fn<() => Request>(() => new Request("http://127.0.0.1:3000/", { headers: HEADERS })),
}))

describe("subscribeToNewsletter", () => {
  it("stores the address as pending and asks the owner of it to confirm", async () => {
    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.PL_PL } }),
    ).resolves.toMatchObject({
      status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT,
    })

    const row = await readSubscriber()
    const token = confirmationTokenOf(row)

    expect(row).toHaveProperty("email", ADDRESS)
    expect(getSentEmails()).toStrictEqual([
      expect.objectContaining({
        from: env.RESEND_EMAIL_FROM,
        idempotencyKey: `${NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION}/${sha256(token)}`,
        to: [ADDRESS],
      }),
    ])
  })

  it("tells nobody but the address itself that it was entered", async () => {
    await executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } })

    expect(getSentEmails().map(({ to }) => to)).toStrictEqual([[ADDRESS]])
  })

  it("gives every attempt a fresh confirmation window", async () => {
    await executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } })
    await executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } })

    const keys = getSentEmails(ADDRESS).map(({ idempotencyKey }) => idempotencyKey)

    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it("reports an address that is already on the list and sends nothing", async () => {
    await db
      .insert(newsletterSubscriber)
      .values({ email: ADDRESS, id: "existing", status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribeToken: "existing-token" })

    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } }),
    ).resolves.toMatchObject({
      status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.ALREADY_SUBSCRIBED,
    })

    await expect(readSubscriber()).resolves.toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED })
    expect(getSentEmails()).toStrictEqual([])
  })

  it("asks an address that had unsubscribed to confirm again", async () => {
    await db
      .insert(newsletterSubscriber)
      .values({ email: ADDRESS, id: "existing", status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED, unsubscribeToken: "existing-token" })

    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } }),
    ).resolves.toMatchObject({
      status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT,
    })

    await expect(db.select().from(newsletterSubscriber)).resolves.toHaveLength(1)
  })

  it("reports a server error when Resend rejects the send", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      Response.json(
        { message: "failed", name: "application_error", statusCode: HTTP.STATUS.INTERNAL_SERVER_ERROR },
        { status: HTTP.STATUS.INTERNAL_SERVER_ERROR },
      ),
    )

    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: ADDRESS, locale: I18N.SUPPORTED_LOCALE.EN_US } }),
    ).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)
  })

  it("rejects an address that is not an email and sends nothing", async () => {
    await expect(
      executeMutation({
        options: subscribeToNewsletterMutation,
        variables: { email: "not-an-email", locale: I18N.SUPPORTED_LOCALE.EN_US },
      }),
    ).rejects.toThrow(ERROR_CODES.VALIDATION)
    expect(getSentEmails()).toStrictEqual([])
  })

  it("rejects a locale the app does not serve", () => {
    const result = newsletterSubscriberZodSchemas.subscribeToNewsletter.safeParse({ email: ADDRESS, locale: "zz-ZZ" })

    expect(result.success).toBe(false)
  })

  it.each([
    { mode: ENVIRONMENT.NAME.TEST, origin: "http://localhost:3000" },
    { mode: ENVIRONMENT.NAME.PREVIEW, origin: `https://${APP_PREVIEW_DOMAIN}` },
    { mode: ENVIRONMENT.NAME.PRODUCTION, origin: APP_URL },
  ])("renders the confirmation link for the $mode deployment the sign-up came through: $origin", async ({ mode, origin }) => {
    vi.stubEnv("MODE", mode)
    vi.mocked(getRequest).mockReturnValue(
      new Request(`${origin}/_serverFn/subscribe`, {
        headers: { origin: "https://untrusted.example", "x-forwarded-host": "untrusted.example" },
      }),
    )

    await executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.PL_PL } })

    const row = await readSubscriber()
    const html = getSentEmails(ADDRESS)[0]?.html

    expect(html).toContain(`href="${origin}/pl-PL/newsletter/confirm?token=${confirmationTokenOf(row)}"`)
    expect(html).toContain('lang="pl-PL"')
    expect(html).not.toContain("untrusted.example")
  })

  it("rejects an untrusted deployment before it says whether an address is on the list", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`${APP_URL}.attacker.example/_serverFn/subscribe`))
    await db
      .insert(newsletterSubscriber)
      .values({ email: ADDRESS, id: "existing", status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribeToken: "existing-token" })

    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })

  it("rejects an untrusted deployment before storing a subscriber or sending email", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`${APP_URL}.attacker.example/_serverFn/subscribe`))

    await expect(
      executeMutation({ options: subscribeToNewsletterMutation, variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(readSubscriber()).resolves.toBeUndefined()
    expect(getSentEmails()).toStrictEqual([])
  })
})

describe("subscribe-to-newsletter recipient limit", () => {
  it("sends at most three confirmations to one address per hour, from any number of clients, and answers the same", async () => {
    const consoleWarn = vi.spyOn(console, "warn").mockReturnValue()
    const results = await Array.fromAsync(["203.0.113.1", "203.0.113.2", "203.0.113.3", "203.0.113.4"], (client) => {
      vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { [HTTP.HEADER.IP_ADDRESS]: client } }))

      return executeMutation({
        options: subscribeToNewsletterMutation,
        variables: { email: SUBSCRIBER, locale: I18N.SUPPORTED_LOCALE.EN_US },
      })
    })

    expect(getSentEmails(ADDRESS)).toHaveLength(3)
    expect(results).toStrictEqual(
      Array.from({ length: 4 }, () => ({ status: NEWSLETTER_SUBSCRIBER.SUBSCRIPTION_RESULT.CONFIRMATION_SENT })),
    )
    expect(consoleWarn).toHaveBeenCalledWith({
      event: LOG_EVENT.RATE_LIMIT.RECIPIENT,
      kind: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION,
    })

    consoleWarn.mockRestore()
  })
})
