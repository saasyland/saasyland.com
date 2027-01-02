import { env } from "cloudflare:workers"

import { checkout } from "@polar-sh/better-auth"
import type { models } from "@polar-sh/sdk/2026-10"
import { DrizzleQueryError } from "drizzle-orm/errors"
import { inspect } from "node:util"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  nextClientAddress,
  postJson,
  signInUnconfirmed,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { polarCore } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import type { handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

import { polarCustomer, polarOrder, signedPolarWebhook } from "~/src/lib/testing/lib/polar"

import { ROUTES } from "~/src/routes"

const dispatch = vi.hoisted(() => ({ handle: vi.fn<typeof handlePolarEvent>() }))

vi.mock(import("~/src/integrations/polar/polar.webhooks"), async (importOriginal) => ({
  ...(await importOriginal()),
  handlePolarEvent: dispatch.handle,
}))

const WEBHOOKS_URL = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, TESTING.APP_URL)

const BUYER_EMAIL = "buyer@example.test"

const PRODUCT = {
  id: "product-sample",
  name: "Sample",
  price: { amount: 1000, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
} as const satisfies Testing["polarProduct"]

const portal = (headers: Headers) => auth.handler(new Request(new URL(ROUTES.API.AUTH.CUSTOMER_PORTAL, TESTING.APP_URL), { headers }))

const deliver = async (type: models.WebhookEventType): Promise<number> => {
  const order = polarOrder({
    checkoutId: null,
    customer: polarCustomer({ externalId: "user-sample", organizationId: env.POLAR_ORGANIZATION_ID }),
    metadata: {},
    product: PRODUCT,
    status: POLAR.ORDER_STATUS.PAID,
  })
  const { body, headers } = signedPolarWebhook({ data: order, secret: env.POLAR_WEBHOOK_SECRET, type })
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: HTTP.METHOD.POST }))

  return response.status
}

beforeEach(() => {
  dispatch.handle.mockReset()
})

describe("the Polar plugin", () => {
  it("adds the Polar plugin to Better Auth", () => {
    expect(auth.options.plugins.map(({ id }) => id)).toContain("polar")
  })

  it("exempts the webhooks from rate limiting", () => {
    expect(auth.options.rateLimit.customRules).toHaveProperty([ROUTES.API.AUTH.POLAR.WEBHOOKS], false)
  })

  it("answers 429 once one address has opened the customer portal as often as the limit allows, and only for that address", async () => {
    const headers = browserHeaders({ ip: nextClientAddress() })

    const attempts = await Array.fromAsync({ length: RATE_LIMIT.LIMITS.BILLING.max + 1 }, () => portal(headers))

    const fromAnotherAddress = await portal(browserHeaders({ ip: nextClientAddress() }))

    expect(attempts.map(({ status }) => status)).toStrictEqual([
      ...Array.from({ length: RATE_LIMIT.LIMITS.BILLING.max }, () => HTTP.STATUS.UNAUTHORIZED),
      HTTP.STATUS.TOO_MANY_REQUESTS,
    ])
    expect(fromAnotherAddress.status).toBe(HTTP.STATUS.UNAUTHORIZED)
  })

  it("adds the portal and the webhooks but no checkout endpoint, so every checkout starts in the feature that sells the product", () => {
    expect(auth.api).not.toHaveProperty("checkout")
    expect(auth.api).toHaveProperty("portal")
    expect(auth.api).toHaveProperty("polarWebhooks")
  })

  it("answers 404 at the path of the plugin's own checkout, which no disabled path closes any more, so adding checkout() to the plugin fails here", async () => {
    const checkoutPath = `${ROUTES.API.AUTH.BASE}${checkout()(polarCore).checkout.path}`

    const response = await auth.handler(postJson({ body: { products: PRODUCT.id }, pathname: checkoutPath }))

    expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
  })

  it("hands a signed event to the Polar event dispatch and acknowledges it", async () => {
    await expect(deliver(POLAR_WEBHOOK_EVENT.ORDER_PAID)).resolves.toBe(HTTP.STATUS.OK)
    expect(dispatch.handle).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: POLAR_WEBHOOK_EVENT.ORDER_PAID }))
  })

  it("answers 500 when a handler fails, so Polar delivers the event again", async () => {
    dispatch.handle.mockRejectedValueOnce(new Error("mirror unavailable"))
    vi.spyOn(console, "error").mockReturnValue()

    await expect(deliver(POLAR_WEBHOOK_EVENT.ORDER_PAID)).resolves.toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)
  })

  it("logs the query of a handler that failed in the database without the values, although the Polar plugin reports it as text", async () => {
    dispatch.handle.mockRejectedValueOnce(
      new DrizzleQueryError("select * from user where email = ?", [BUYER_EMAIL], new Error("D1 is down")),
    )
    const logged = vi.spyOn(console, "error").mockReturnValue()

    await expect(deliver(POLAR_WEBHOOK_EVENT.ORDER_PAID)).resolves.toBe(HTTP.STATUS.INTERNAL_SERVER_ERROR)

    const lines = inspect(logged.mock.calls, { depth: null })

    expect(lines).toContain("select * from user where email = ?")
    expect(lines).not.toContain(BUYER_EMAIL)
  })

  it("refuses the customer portal, which shows licence keys, to a customer whose email is not confirmed", async () => {
    const unconfirmed = await signInUnconfirmed()

    const refused = await portal(unconfirmed.headers)

    expect(refused.status).toBe(HTTP.STATUS.FORBIDDEN)
    await expect(refused.json()).resolves.toMatchObject({ code: ERROR_CODES.EMAIL_NOT_VERIFIED.code })

    const signedOut = await portal(browserHeaders())

    expect(signedOut.status).toBe(HTTP.STATUS.UNAUTHORIZED)
  })
})
