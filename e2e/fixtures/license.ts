import type { APIRequestContext, Page } from "@playwright/test"
import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { licensePolarProduct } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

import { polarCustomer, polarOrder, signedPolarWebhook } from "~/src/lib/testing/lib/polar"

import { TEST_POLAR, TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { deliverAcceptedWebhook } from "~/e2e/fixtures/polar-webhooks"
import { expect } from "~/e2e/fixtures/test"
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }

interface Purchase {
  readonly tier: License["select"]["tier"]
  readonly userId: User["select"]["id"]
}

interface PaidOrder extends Purchase {
  readonly productId?: models.Product["id"]
  readonly withdrawalConsent?: boolean
}

const signedWebhookFrom = async ({
  params,
  path,
  request,
}: {
  readonly params: Record<string, string>
  readonly path: string
  readonly request: APIRequestContext
}): Promise<E2e["signedWebhook"]> => {
  const response = await request.get(path, { params })
  expect(response.ok()).toBe(true)

  return e2eZodSchemas.signedWebhook.parse(await response.json())
}

const consentFields = (withdrawalConsent: boolean) => ({ [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: withdrawalConsent })

export const signPaidOrder = ({
  paidOrder: { productId, tier, userId, withdrawalConsent = false },
  secret = TEST_POLAR.POLAR_WEBHOOK_SECRET,
}: {
  readonly paidOrder: PaidOrder
  readonly secret?: string
}): E2e["signedWebhook"] => {
  const paid = polarOrder({
    checkoutId: null,
    customer: polarCustomer({ externalId: userId, organizationId: TEST_POLAR.POLAR_ORGANIZATION_ID }),
    metadata: {},
    product: licensePolarProduct({ id: productId ?? TEST_PRODUCT_IDS[tier], tier }),
    status: POLAR.ORDER_STATUS.PAID,
  })
  const order = { ...paid, custom_field_data: consentFields(withdrawalConsent) }

  return signedPolarWebhook({ data: order, secret, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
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

  return e2eZodSchemas.refundedPurchase.parse(await response.json())
}

export const refundOrder = async ({
  orderId,
  request,
}: {
  readonly orderId: Order["select"]["id"]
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
  readonly orderId: Order["select"]["id"]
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
  readonly orderId: Order["select"]["id"]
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
  readonly orderId: Order["select"]["id"]
  readonly request: APIRequestContext
}): Promise<E2e["signedWebhook"]> => signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/revoke", request })

export const signRefund = ({
  orderId,
  request,
}: {
  readonly orderId: Order["select"]["id"]
  readonly request: APIRequestContext
}): Promise<E2e["signedWebhook"]> => signedWebhookFrom({ params: { order: orderId }, path: "/__test/polar/refund", request })

export const revokeLicenseKey = async ({
  orderId,
  request,
}: {
  readonly orderId: Order["select"]["id"]
  readonly request: APIRequestContext
}): Promise<void> => {
  await deliverAcceptedWebhook({ request, signedWebhook: await signRevocation({ orderId, request }) })
}

export const closeDispute = async ({
  orderId,
  request,
  status,
}: {
  readonly orderId: Order["select"]["id"]
  readonly request: APIRequestContext
  readonly status: models.DisputeStatus
}): Promise<void> => {
  const response = await request.get("/__test/polar/dispute", { params: { order: orderId, status } })
  expect(response.ok()).toBe(true)
  const { disputeUpdated, grantRevoked } = e2eZodSchemas.closedDispute.parse(await response.json())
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
  readonly userId: User["select"]["id"]
}): Promise<string> => {
  const response = await request.get("/__test/polar/customer", { params: { customer: userId } })
  expect(response.ok()).toBe(true)

  return e2eZodSchemas.customer.parse(await response.json()).email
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
  readonly guestPurchase: Pick<License["select"], "tier"> & Pick<User["select"], "email" | "name">
  readonly request: APIRequestContext
}) => {
  const response = await request.get("/__test/polar/guest-purchase", { params: { email, name, tier } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = e2eZodSchemas.payment.parse(await response.json())
  await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })
  await deliverAcceptedWebhook({ request, signedWebhook: grantCreated })

  return { key, orderId }
}

export const startedCheckouts = async ({ customer, request }: { readonly customer: string; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/checkouts", { params: { customer } })
  expect(response.ok()).toBe(true)

  return e2eZodSchemas.checkouts.parse(await response.json())
}

export const payCheckout = async ({ checkout, request }: { readonly checkout: string; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/polar/pay", { params: { checkout } })
  expect(response.ok()).toBe(true)
  const { grantCreated, key, orderId, orderPaid } = e2eZodSchemas.payment.parse(await response.json())

  await deliverAcceptedWebhook({ request, signedWebhook: orderPaid })
  await deliverAcceptedWebhook({ request, signedWebhook: grantCreated })

  return { key, orderId }
}

export const showLicenseKey = async (page: Page): Promise<void> => {
  const reveal = page.getByRole("button", { exact: true, name: licenseMessages.reveal })
  await waitForHydration(reveal)
  await reveal.click()
}
