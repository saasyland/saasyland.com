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

export const deliverWebhook = async ({ request, signedWebhook: { body, headers } }: { readonly request: APIRequestContext; readonly signedWebhook: SignedWebhook }): Promise<APIResponse> =>
  request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, { data: body, headers })

const post = async ({ request, webhook }: { readonly request: APIRequestContext; readonly webhook: SignedWebhook }): Promise<void> => {
  expect((await deliverWebhook({ request, signedWebhook: webhook })).ok()).toBe(true)
}

const signedWebhookFrom = async ({ params, path, request }: { readonly params: Record<string, string>; readonly path: string; readonly request: APIRequestContext }): Promise<SignedWebhook> => {
  const response = await request.get(path, { params })
  expect(response.ok()).toBe(true)
  return signedWebhookSchema.parse(await response.json())
}

const consentFields = (withdrawalConsent: boolean) => ({ [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: withdrawalConsent })

export const signPaidOrder = ({
  paidOrder: { productId, tier, userId, withdrawalConsent = false },
  secret = TEST_POLAR.POLAR_WEBHOOK_SECRET,
}: {
  readonly paidOrder: PaidOrder
  readonly secret?: string
}): SignedWebhook => {
  const paid = polarOrder({
    checkoutId: null,
    customer: polarCustomer({ externalId: userId, organizationId: TEST_POLAR.POLAR_ORGANIZATION_ID }),
    metadata: {},
    product: licensePolarProduct({ tier, id: productId ?? TEST_PRODUCT_IDS[tier] }),
    status: POLAR_ORDER_STATUS.PAID,
  })
  const order = { ...paid, custom_field_data: consentFields(withdrawalConsent) }
  return signedPolarWebhook({ data: order, secret, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
}

export const deliverPaidOrder = async ({ order, request }: { readonly order: PaidOrder; readonly request: APIRequestContext }): Promise<void> => {
  await post({ request, webhook: signPaidOrder({ paidOrder: order }) })
}

export const signedPurchase = async ({ purchase: { tier, userId }, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/purchase", { params: { customer: userId, tier } })
  expect(response.ok()).toBe(true)
  return purchaseSchema.parse(await response.json())
}

export const refundOrder = async ({ amount, orderId, request }: { readonly amount?: number; readonly orderId: string; readonly request: APIRequestContext }): Promise<void> => {
  const params = amount === undefined ? { order: orderId } : { amount: String(amount), order: orderId }
  await post({ request, webhook: await signedWebhookFrom({ request, path: "/__test/polar/refund", params }) })
}

export const deliverOrderRefunded = async ({ orderId, request }: { readonly orderId: string; readonly request: APIRequestContext }): Promise<void> => {
  await post({ request, webhook: await signedWebhookFrom({ request, path: "/__test/polar/refunded", params: { order: orderId } }) })
}

export const signRevocation = ({ orderId, request }: { readonly orderId: string; readonly request: APIRequestContext }): Promise<SignedWebhook> =>
  signedWebhookFrom({ request, path: "/__test/polar/revoke", params: { order: orderId } })

export const signRefund = ({ orderId, request }: { readonly orderId: string; readonly request: APIRequestContext }): Promise<SignedWebhook> =>
  signedWebhookFrom({ request, path: "/__test/polar/refund", params: { order: orderId } })

export const revokeLicenseKey = async ({ orderId, request }: { readonly orderId: string; readonly request: APIRequestContext }): Promise<void> => {
  await post({ request, webhook: await signRevocation({ request, orderId }) })
}

const closedDisputeSchema = zod.object({ disputeUpdated: signedWebhookSchema, grantRevoked: signedWebhookSchema })

export const closeDispute = async ({ orderId, request, status }: { readonly orderId: string; readonly request: APIRequestContext; readonly status: models.DisputeStatus }): Promise<void> => {
  const response = await request.get("/__test/polar/dispute", { params: { order: orderId, status } })
  expect(response.ok()).toBe(true)
  const { disputeUpdated, grantRevoked } = closedDisputeSchema.parse(await response.json())
  await post({ request, webhook: disputeUpdated })
  await post({ request, webhook: grantRevoked })
}

export const cutOffPolar = async ({ key, request }: { readonly key: string; readonly request: APIRequestContext }): Promise<void> => {
  const response = await request.get("/__test/polar/cut-off", { params: { key } })
  expect(response.ok()).toBe(true)
}

export const polarCustomerEmail = async ({ request, userId }: { readonly request: APIRequestContext; readonly userId: string }): Promise<string> => {
  const response = await request.get("/__test/polar/customer", { params: { customer: userId } })
  expect(response.ok()).toBe(true)
  return customerSchema.parse(await response.json()).email
}

export const orderLicense = async ({ purchase, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const { grantCreated, key, orderId, orderPaid, orderRefunded } = await signedPurchase({ request, purchase })

  await post({ request, webhook: orderPaid })

  return {
    issueKey: async () => {
      await post({ request, webhook: grantCreated })
    },
    key,
    orderId,
    redeliverPayment: async () => {
      await post({ request, webhook: orderPaid })
    },
    refund: async () => {
      await post({ request, webhook: orderRefunded })
    },
  }
}

export const buyLicense = async ({ purchase, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const { issueKey, key, orderId, refund } = await orderLicense({ request, purchase })
  await issueKey()

  return { key, orderId, refund }
}

export const deliverGuestOrder = async ({ guestPurchase: { email, name, tier }, request }: { readonly guestPurchase: GuestPurchase; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/guest-purchase", { params: { email, name, tier } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = paymentSchema.parse(await response.json())
  await post({ request, webhook: orderPaid })
  await post({ request, webhook: grantCreated })
  return { key, orderId }
}

export const startedCheckouts = async ({ customer, request }: { readonly customer: string; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/checkouts", { params: { customer } })
  expect(response.ok()).toBe(true)
  return checkoutsSchema.parse(await response.json())
}

export const payCheckout = async ({ checkout, request }: { readonly checkout: string; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/pay", { params: { checkout } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = paymentSchema.parse(await response.json())

  await post({ request, webhook: orderPaid })
  await post({ request, webhook: grantCreated })

  return { key, orderId }
}

export const showLicenseKey = async (page: Page): Promise<void> => {
  const reveal = page.getByRole("button", { exact: true, name: licenseMessages.reveal })
  await new BasePage(page).waitForHydration(reveal)
  await reveal.click()
}
