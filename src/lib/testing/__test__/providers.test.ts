import { env } from "cloudflare:workers"

import { createElement } from "react"

import { beforeEach, describe, expect, it } from "vite-plus/test"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { POLAR_API, createPolarOrder, polarApi, revokePolarScope, seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"
import { polarCheckouts } from "~/src/lib/testing/mocks/polar-checkouts"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"
import { getSentEmails, resendApi } from "~/src/lib/testing/mocks/resend"

const RESEND_EMAILS = `${resendApi.origin}/emails`
const POLAR_CHECKOUTS = `${polarApi.origin}${POLAR_API.CHECKOUTS}`
const POLAR_CUSTOMER_SESSIONS = `${polarApi.origin}${POLAR_API.CUSTOMER_SESSIONS}`

const STARTER_KIT: Testing["polarProduct"] = {
  id: crypto.randomUUID(),
  name: "Starter kit",
  price: { amount: 4900, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
}

const MONTHLY_PLAN: Testing["polarProduct"] = {
  id: crypto.randomUUID(),
  name: "Monthly plan",
  price: { amount: 1900, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: "month",
}

const checkoutBody = (productId: string) => ({
  allow_discount_codes: false,
  customer_email: "ada@example.test",
  customer_ip_address: null,
  customer_name: "Ada Lovelace",
  external_customer_id: "customer",
  metadata: {},
  products: [productId],
  success_url: "http://localhost:3000/app",
})

const adHocPrice = (amount: number) => ({ amount_type: POLAR.FIXED_PRICE, price_amount: amount, price_currency: POLAR.PRICE.CURRENCY })

const post = ({ body, token, url }: { readonly body: unknown; readonly token: string; readonly url: string }): Promise<Response> =>
  fetch(url, {
    body: JSON.stringify(body),
    headers: { authorization: `Bearer ${token}`, "content-type": HTTP.CONTENT_TYPE.JSON },
    method: HTTP.METHOD.POST,
  })

describe("Resend test double", () => {
  it("delivers what the Resend SDK sends", async () => {
    const id = await sendEmail({
      idempotency: { purpose: "double", token: "token" },
      locale: I18N.DEFAULT_LOCALE,
      namespace: NAMESPACES.COMMON,
      react: createElement("p", null, "Hello"),
      subject: "Hello",
      to: "ada@example.test",
    })

    expect(getSentEmails("ada@example.test")).toStrictEqual([
      expect.objectContaining({ from: env.RESEND_EMAIL_FROM, id, to: ["ada@example.test"] }),
    ])
    expect(takeProviderRefusals()).toStrictEqual([])
  })

  it.each([
    ["an invalid recipient", { from: env.RESEND_EMAIL_FROM, html: "<p>Hi</p>", subject: "Hi", to: "not-an-address" }],
    ["a missing subject", { from: env.RESEND_EMAIL_FROM, html: "<p>Hi</p>", to: "ada@example.test" }],
    [
      "a field Resend does not know",
      { from: env.RESEND_EMAIL_FROM, html: "<p>Hi</p>", subject: "Hi", to: "ada@example.test", tracking: true },
    ],
  ])("answers 422 to %s, delivers nothing and records the refusal", async (_case, body) => {
    const response = await post({ body, token: env.RESEND_API_KEY, url: RESEND_EMAILS })

    expect(response.status).toBe(HTTP.STATUS.UNPROCESSABLE_CONTENT)
    await expect(response.json()).resolves.toMatchObject({ name: "validation_error" })
    expect(getSentEmails()).toStrictEqual([])
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("answers 401 to a request without the configured API key", async () => {
    const response = await post({ body: {}, token: "re_wrong", url: RESEND_EMAILS })

    expect(response.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("answers 409 when an idempotency key is reused for a different email", async () => {
    const email = { from: env.RESEND_EMAIL_FROM, html: "<p>Hi</p>", subject: "Hi", to: "ada@example.test" }
    const send = (subject: string) =>
      fetch(RESEND_EMAILS, {
        body: JSON.stringify({ ...email, subject }),
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "idempotency-key": "same-key" },
        method: HTTP.METHOD.POST,
      })

    await expect(send("Hi")).resolves.toHaveProperty("status", HTTP.STATUS.OK)
    await expect(send("Hello")).resolves.toHaveProperty("status", HTTP.STATUS.CONFLICT)
    expect(getSentEmails()).toHaveLength(1)
    expect(takeProviderRefusals()).toHaveLength(1)
  })
})

describe("Polar test double", () => {
  beforeEach(() => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [STARTER_KIT, MONTHLY_PLAN] })
  })

  it("serves an order through the Polar SDK", async () => {
    const order = createPolarOrder({ externalCustomerId: "customer", productId: STARTER_KIT.id })

    await expect(polar.orders.get(order.id)).resolves.toStrictEqual(order)
  })

  it("opens a customer session on Polar's portal for a customer it holds, as the Better Auth portal asks", async () => {
    const order = createPolarOrder({ externalCustomerId: "portal-customer", productId: STARTER_KIT.id })

    const response = await post({
      body: { external_customer_id: "portal-customer" },
      token: env.POLAR_ACCESS_TOKEN,
      url: POLAR_CUSTOMER_SESSIONS,
    })

    expect(response.status).toBe(HTTP.STATUS.CREATED)

    const session = testingZodSchemas.customerSession.parse(await response.json())
    const portal = new URL(session.customer_portal_url)

    expect(`${portal.origin}${portal.pathname}`).toBe(`${polarCheckoutOrigin(env.POLAR_SERVER)}${TESTING.POLAR_CUSTOMER_PORTAL_PATH}`)
    expect(portal.searchParams.get(POLAR.CUSTOMER_SESSION_TOKEN_PARAM)).toBe(session.token)
    expect(session.customer_id).toBe(order.customer_id)
  })

  it("refuses a customer session for a customer it does not hold, as Polar does", async () => {
    const response = await post({
      body: { external_customer_id: "unknown-customer" },
      token: env.POLAR_ACCESS_TOKEN,
      url: POLAR_CUSTOMER_SESSIONS,
    })

    expect(response.status).toBe(HTTP.STATUS.UNPROCESSABLE_CONTENT)
    expect(takeProviderRefusals()).toStrictEqual([`POST ${POLAR_CUSTOMER_SESSIONS}: body.external_customer_id: Customer does not exist.`])
  })

  it("answers 404 for an order it does not hold, as Polar does, without refusing the request", async () => {
    await expect(polar.orders.get(crypto.randomUUID())).rejects.toThrow("ResourceNotFound")
    expect(takeProviderRefusals()).toStrictEqual([])
  })

  it("opens a checkout for a recurring product at its price, as Polar does for a subscription", async () => {
    const checkout = await polar.checkouts.create(checkoutBody(MONTHLY_PLAN.id))

    expect(checkout).toMatchObject({
      amount: MONTHLY_PLAN.price.amount,
      currency: MONTHLY_PLAN.price.currency.toLowerCase(),
      net_amount: MONTHLY_PLAN.price.amount,
      product: { is_recurring: true, recurring_interval: MONTHLY_PLAN.recurringInterval, recurring_interval_count: 1 },
      product_id: MONTHLY_PLAN.id,
    })
    expect(polarCheckouts()).toStrictEqual([checkout])
  })

  it("answers 422 to a checkout for a product the organization does not sell and records why", async () => {
    const productId = crypto.randomUUID()

    const response = await post({ body: checkoutBody(productId), token: env.POLAR_ACCESS_TOKEN, url: POLAR_CHECKOUTS })

    expect(response.status).toBe(HTTP.STATUS.UNPROCESSABLE_CONTENT)
    expect(takeProviderRefusals()).toStrictEqual([
      `POST ${POLAR_CHECKOUTS}: body.products: ${productId} is not a product of the organization`,
    ])
    expect(polarCheckouts()).toStrictEqual([])
  })

  it("forgets the products a test seeded when it is reset", async () => {
    polarApi.reset()

    const response = await post({ body: checkoutBody(MONTHLY_PLAN.id), token: env.POLAR_ACCESS_TOKEN, url: POLAR_CHECKOUTS })

    expect(response.status).toBe(HTTP.STATUS.UNPROCESSABLE_CONTENT)
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it.each([
    ["a checkout without the buyer's account", { external_customer_id: undefined }, "body"],
    ["a checkout with a field Polar does not know", { coupon: "LAUNCH" }, "body"],
    ["a checkout priced for a product it does not sell", { prices: { [MONTHLY_PLAN.id]: [adHocPrice(STARTER_KIT.price.amount)] } }, "body"],
    ["a checkout priced under Polar's minimum", { prices: { [STARTER_KIT.id]: [adHocPrice(POLAR.PRICE.MINIMUM_AMOUNT - 1)] } }, "body"],
  ])("answers 422 to %s and records the refusal", async (_case, change, location) => {
    const response = await post({
      body: { ...checkoutBody(STARTER_KIT.id), ...change },
      token: env.POLAR_ACCESS_TOKEN,
      url: POLAR_CHECKOUTS,
    })

    expect(response.status).toBe(HTTP.STATUS.UNPROCESSABLE_CONTENT)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`: ${location}: `)])
  })

  it("answers 401 to a request without the configured access token", async () => {
    const order = POLAR_API.ORDER.replace(":id", crypto.randomUUID())

    await expect(fetch(`${polarApi.origin}${order}`)).resolves.toHaveProperty("status", HTTP.STATUS.UNAUTHORIZED)
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("answers 403 to a request that needs a scope the token lacks, as Polar does, and records the refusal", async () => {
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(polar.products.list({ limit: POLAR.PAGE_SIZE })).rejects.toThrow("insufficient_scope")
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`: the token lacks the ${POLAR.SCOPE.PRODUCTS} scope`)])
  })

  it("answers 422 to a product listing with a query it does not expect", async () => {
    await expect(polar.products.list({ is_archived: false, limit: POLAR.PAGE_SIZE })).rejects.toThrow(
      `Polar API returned an error: ${HTTP.STATUS.UNPROCESSABLE_CONTENT}`,
    )
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(": query: ")])
  })

  it("refuses an endpoint the application never calls", async () => {
    const response = await fetch(`${polarApi.origin}${POLAR_API.PRODUCTS}unused-product`, {
      headers: { authorization: `Bearer ${env.POLAR_ACCESS_TOKEN}` },
      method: HTTP.METHOD.DELETE,
    })

    expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
    expect(takeProviderRefusals()).toHaveLength(1)
  })
})

describe("outbound requests", () => {
  it("fail like an offline network for any origin no provider double serves", async () => {
    await expect(fetch("https://example.com/")).rejects.toThrow("tests run offline")
  })
})
