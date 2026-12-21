import type { APIRequestContext, Page } from "@playwright/test"
import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { polarCustomer, polarOrder, signedPolarWebhook } from "~/src/platform/testing/lib/polar"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { licensePolarProduct } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_CHECKOUT_FIELD, LICENSE_WEBHOOK_EVENTS, type LicenseTier } from "~/src/modules/license/license.constants"

import { TEST_POLAR, TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { type SignedWebhook, deliverAcceptedWebhook, signedWebhookSchema } from "~/e2e/fixtures/polar-webhooks"
import { expect } from "~/e2e/fixtures/test"
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }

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

const checkoutSchema = zod.object({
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
})

const checkoutsSchema = zod.array(checkoutSchema)

const paymentSchema = zod.object({
  grantCreated: signedWebhookSchema,
  key: zod.string(),
  orderId: zod.string(),
  orderPaid: signedWebhookSchema,
})

const purchaseSchema = paymentSchema.extend({ orderRefunded: signedWebhookSchema })

const customerSchema = zod.object({ email: zod.string() })

const signedWebhookFrom = async ({
  params,
  path,
  request,
}: {
  readonly params: Record<string, string>
  readonly path: string
  readonly request: APIRequestContext
}): Promise<SignedWebhook> => {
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
    product: licensePolarProduct({ id: productId ?? TEST_PRODUCT_IDS[tier], tier }),
    status: POLAR_ORDER_STATUS.PAID,
  })
  const order = { ...paid, custom_field_data: consentFields(withdrawalConsent) }

  return signedPolarWebhook({ data: order, secret, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
}

export const deliverPaidOrder = async ({
  order,
  request,
}: {
  readonly order: PaidOrder
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({ request, signedWebhook: signPaidOrder({ paidOrder: order }) })
}

export const signedPurchase = async ({
  purchase: { tier, userId },
  request,
}: {
  readonly purchase: Purchase
  readonly request: APIRequestContext
}) => {
  const response = await request.get("/__test/polar/purchase", { params: { customer: userId, tier } })
  expect(response.ok()).toBe(true)

  return purchaseSchema.parse(await response.json())
}

export const refundOrder = async ({
  orderId,
  request,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({
    request,
    signedWebhook: await signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/refund", request }),
  })
}

export const refundPartOfOrder = async ({
  amount,
  orderId,
  request,
}: {
  readonly amount: number
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({
    request,
    signedWebhook: await signedWebhookFrom({ params: { amount: String(amount), order: orderId }, path: "/__test/polar/refund", request }),
  })
}

export const deliverOrderRefunded = async ({
  orderId,
  request,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({
    request,
    signedWebhook: await signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/refunded", request }),
  })
}

export const signRevocation = ({
  orderId,
  request,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<SignedWebhook> => signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/revoke", request })

export const signRefund = ({
  orderId,
  request,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<SignedWebhook> => signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/refund", request })

export const revokeLicenseKey = async ({
  orderId,
  request,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({ request, signedWebhook: await signRevocation({ orderId, request }) })
}

const closedDisputeSchema = zod.object({ disputeUpdated: signedWebhookSchema, grantRevoked: signedWebhookSchema })

export const closeDispute = async ({
  orderId,
  request,
  status,
}: {
  readonly orderId: string
  readonly request: APIRequestContext
  readonly status: models.DisputeStatus
}): Promise<void> => {
  const response = await request.get("/__test/polar/dispute", { params: { order: orderId, status } })
  expect(response.ok()).toBe(true)
  const { disputeUpdated, grantRevoked } = closedDisputeSchema.parse(await response.json())
  await deliverAcceptedWebhook({ request, signedWebhook: disputeUpdated })
  await deliverAcceptedWebhook({ request, signedWebhook: grantRevoked })
}

export const cutOffPolar = async ({ key, request }: { readonly key: string; readonly request: APIRequestContext }): Promise<void> => {
  const response = await request.get("/__test/polar/cut-off", { params: { key } })
  expect(response.ok()).toBe(true)
}

export const polarCustomerEmail = async ({
  request,
  userId,
}: {
  readonly request: APIRequestContext
  readonly userId: string
}): Promise<string> => {
  const response = await request.get("/__test/polar/customer", { params: { customer: userId } })
  expect(response.ok()).toBe(true)

  return customerSchema.parse(await response.json()).email
}

export const orderLicense = async ({ purchase, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const { grantCreated, key, orderId, orderPaid, orderRefunded } = await signedPurchase({ purchase, request })

  await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })

  return {
    issueKey: async () => {
      await deliverAcceptedWebhook({ request, signedWebhook: grantCreated })
    },

    key,
    orderId,

    redeliverPayment: async () => {
      await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })
    },

    refund: async () => {
      await deliverAcceptedWebhook({ request, signedWebhook: orderRefunded })
    },
  }
}

export const buyLicense = async ({ purchase, request }: { readonly purchase: Purchase; readonly request: APIRequestContext }) => {
  const { issueKey, key, orderId, refund } = await orderLicense({ purchase, request })
  await issueKey()

  return { key, orderId, refund }
}

export const deliverGuestOrder = async ({
  guestPurchase: { email, name, tier },
  request,
}: {
  readonly guestPurchase: GuestPurchase
  readonly request: APIRequestContext
}) => {
  const response = await request.get("/__test/polar/guest-purchase", { params: { email, name, tier } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = paymentSchema.parse(await response.json())
  await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })
  await deliverAcceptedWebhook({ request, signedWebhook: grantCreated })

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

  await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })
  await deliverAcceptedWebhook({ request, signedWebhook: grantCreated })

  return { key, orderId }
}

export const showLicenseKey = async (page: Page): Promise<void> => {
  const reveal = page.getByRole("button", { exact: true, name: licenseMessages.reveal })
  await waitForHydration(reveal)
  await reveal.click()
}
