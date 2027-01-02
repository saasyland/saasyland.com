import { eq } from "drizzle-orm"
import { assert, beforeEach, describe, expect, it } from "vite-plus/test"

import { createNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { RESEND } from "~/src/integrations/resend/resend.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"

import { Route as UnsubscribeRoute } from "~/src/routes/_site._marketing.newsletter.unsubscribe"

import { ROUTES } from "~/src/routes"

const TOKEN = "f".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

const postTo = async (url: string) => {
  const handlers = UnsubscribeRoute.options.server?.handlers
  assert(typeof handlers === "object" && handlers.POST)
  const response = await handlers.POST({
    context: { nonce: createNonce() },

    next: () => {
      throw new Error("The handler answers the request itself")
    },

    params: {},
    pathname: ROUTES.NEWSLETTER.UNSUBSCRIBE,
    request: new Request(url, {
      body: RESEND.ONE_CLICK_UNSUBSCRIBE,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      method: HTTP.METHOD.POST,
    }),
  })
  assert(response instanceof Response)

  return response
}

const statusOf = async () => {
  const [row] = await db.select().from(newsletterSubscriber).where(eq(newsletterSubscriber.id, "one-click"))

  return row
}

beforeEach(async () => {
  await db.delete(newsletterSubscriber)
  await db.insert(newsletterSubscriber).values({
    email: "one-click@example.test",
    id: "one-click",
    status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
    subscribedAt: new Date(),
    unsubscribeToken: TOKEN,
  })
})

describe("one-click unsubscribe", () => {
  it("unsubscribes the address the link's token names when a mail client posts to it", async () => {
    const response = await postTo(`https://saasyland.com/pl-PL/newsletter/unsubscribe?token=${TOKEN}`)

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(response.json()).resolves.toStrictEqual({ unsubscribed: true })

    const row = await statusOf()

    expect(row?.status).toBe(NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED)
    expect(row?.unsubscribedAt).toBeInstanceOf(Date)
  })

  it("refuses a post without a valid token and changes nothing", async () => {
    const response = await postTo("https://saasyland.com/newsletter/unsubscribe?token=short")

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toStrictEqual({ unsubscribed: false })
    await expect(statusOf()).resolves.toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED, unsubscribedAt: null })
  })
})
