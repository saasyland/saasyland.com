import type { APIRequestContext, APIResponse, Page } from "@playwright/test"
import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { licensePolarProduct } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_CHECKOUT_FIELD, LICENSE_WEBHOOK_EVENTS, type LicenseTier } from "~/src/modules/license/license.constants"
import { polarCustomer, polarOrder, signedPolarWebhook } from "~/src/platform/testing/lib/polar"
import { ROUTES } from "~/src/routes"
import { TEST_POLAR, TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import { expect } from "~/e2e/fixtures/test"
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }
import { BasePage } from "~/e2e/pages/base-page"
import { expect } from "./test"

interface Purchase {
  readonly tier: LicenseTier
  readonly userId: string
}

interface PaidOrder extends Purchase {
  readonly productId?: string
  readonly withdrawalConsent?: boolean
}

interface GuestPurchase {
  readonly email: string
  readonly name: string
  readonly tier: LicenseTier
}

const checkoutsSchema = zod.array(
  zod.object({
    allow_discount_codes: zod.boolean(),
    custom_field_data: zod.record(zod.string(), zod.unknown()),
    customer_email: zod.string(),
    discount_id: zod.string().nullable(),
    embed_origin: zod.string().nullable(),
    external_customer_id: zod.string(),
    id: zod.string(),
    locale: zod.string(),
    metadata: zod.record(zod.string(), zod.unknown()),
    product_id: zod.string(),
    return_url: zod.string(),
    total_amount: zod.int(),
  }),
)

const signedWebhookSchema = zod.object({ body: zod.string(), headers: zod.record(zod.string(), zod.string()) })

const paymentSchema = zod.object({ grantCreated: signedWebhookSchema, key: zod.string(), orderId: zod.string(), orderPaid: signedWebhookSchema })

const purchaseSchema = paymentSchema.extend({ orderRefunded: signedWebhookSchema })

const customerSchema = zod.object({ email: zod.string() })

export type SignedWebhook = zod.infer<typeof signedWebhookSchema>

export const deliverWebhook = async (request: APIRequestContext, { body, headers }: SignedWebhook): Promise<APIResponse> =>
  request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, { data: body, headers })

const post = async (request: APIRequestContext, webhook: SignedWebhook): Promise<void> => {
  expect((await deliverWebhook(request, webhook)).ok()).toBe(true)
}

const signedWebhookFrom = async (request: APIRequestContext, path: string, params: Record<string, string>): Promise<SignedWebhook> => {
  const response = await request.get(path, { params })
  expect(response.ok()).toBe(true)
  return signedWebhookSchema.parse(await response.json())
}

const consentFields = (withdrawalConsent: boolean) => ({ [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: withdrawalConsent })

export const signPaidOrder = (
  { productId, tier, userId, withdrawalConsent = false }: PaidOrder,
  secret: string = TEST_POLAR.POLAR_WEBHOOK_SECRET,
): SignedWebhook => {
  const paid = polarOrder({
    checkoutId: null,
    customer: polarCustomer(TEST_POLAR.POLAR_ORGANIZATION_ID, userId),
    metadata: {},
    product: licensePolarProduct(tier, productId ?? TEST_PRODUCT_IDS[tier]),
    status: POLAR_ORDER_STATUS.PAID,
  })
  const order = { ...paid, custom_field_data: consentFields(withdrawalConsent) }
  return signedPolarWebhook({ data: order, secret, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
}

export const deliverPaidOrder = async (request: APIRequestContext, order: PaidOrder): Promise<void> => {
  await post(request, signPaidOrder(order))
}

export const signedPurchase = async (request: APIRequestContext, { tier, userId }: Purchase) => {
  const response = await request.get("/__test/polar/purchase", { params: { customer: userId, tier } })
  expect(response.ok()).toBe(true)
  return purchaseSchema.parse(await response.json())
}

export const refundOrder = async (request: APIRequestContext, orderId: string, amount?: number): Promise<void> => {
  const params = amount === undefined ? { order: orderId } : { amount: String(amount), order: orderId }
  await post(request, await signedWebhookFrom(request, "/__test/polar/refund", params))
}

export const deliverOrderRefunded = async (request: APIRequestContext, orderId: string): Promise<void> => {
  await post(request, await signedWebhookFrom(request, "/__test/polar/refunded", { order: orderId }))
}

export const signRevocation = (request: APIRequestContext, orderId: string): Promise<SignedWebhook> =>
  signedWebhookFrom(request, "/__test/polar/revoke", { order: orderId })

export const signRefund = (request: APIRequestContext, orderId: string): Promise<SignedWebhook> =>
  signedWebhookFrom(request, "/__test/polar/refund", { order: orderId })

export const revokeLicenseKey = async (request: APIRequestContext, orderId: string): Promise<void> => {
  await post(request, await signRevocation(request, orderId))
}

const closedDisputeSchema = zod.object({ disputeUpdated: signedWebhookSchema, grantRevoked: signedWebhookSchema })

export const closeDispute = async (request: APIRequestContext, orderId: string, status: models.DisputeStatus): Promise<void> => {
  const response = await request.get("/__test/polar/dispute", { params: { order: orderId, status } })
  expect(response.ok()).toBe(true)
  const { disputeUpdated, grantRevoked } = closedDisputeSchema.parse(await response.json())
  await post(request, disputeUpdated)
  await post(request, grantRevoked)
}

export const cutOffPolar = async (request: APIRequestContext, key: string): Promise<void> => {
  const response = await request.get("/__test/polar/cut-off", { params: { key } })
  expect(response.ok()).toBe(true)
}

export const polarCustomerEmail = async (request: APIRequestContext, userId: string): Promise<string> => {
  const response = await request.get("/__test/polar/customer", { params: { customer: userId } })
  expect(response.ok()).toBe(true)
  return customerSchema.parse(await response.json()).email
}

export const orderLicense = async (request: APIRequestContext, purchase: Purchase) => {
  const { grantCreated, key, orderId, orderPaid, orderRefunded } = await signedPurchase(request, purchase)

  await post(request, orderPaid)

  return {
    issueKey: async () => {
      await post(request, grantCreated)
    },
    key,
    orderId,
    redeliverPayment: async () => {
      await post(request, orderPaid)
    },
    refund: async () => {
      await post(request, orderRefunded)
    },
  }
}

export const buyLicense = async (request: APIRequestContext, purchase: Purchase) => {
  const { issueKey, key, orderId, refund } = await orderLicense(request, purchase)
  await issueKey()

  return { key, orderId, refund }
}

export const deliverGuestOrder = async (request: APIRequestContext, { email, name, tier }: GuestPurchase) => {
  const response = await request.get("/__test/polar/guest-purchase", { params: { email, name, tier } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = paymentSchema.parse(await response.json())
  await post(request, orderPaid)
  await post(request, grantCreated)
  return { key, orderId }
}

export const startedCheckouts = async (request: APIRequestContext, customer: string) => {
  const response = await request.get("/__test/polar/checkouts", { params: { customer } })
  expect(response.ok()).toBe(true)
  return checkoutsSchema.parse(await response.json())
}

export const payCheckout = async (request: APIRequestContext, checkout: string) => {
  const response = await request.get("/__test/polar/pay", { params: { checkout } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = paymentSchema.parse(await response.json())

  await post(request, orderPaid)
  await post(request, grantCreated)

  return { key, orderId }
}

export const showLicenseKey = async (page: Page): Promise<void> => {
  const reveal = page.getByRole("button", { exact: true, name: licenseMessages.reveal })
  await new BasePage(page).waitForHydration(reveal)
  await reveal.click()
}
