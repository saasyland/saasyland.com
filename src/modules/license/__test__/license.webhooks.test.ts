import { env } from "cloudflare:workers"

import { PolarNetworkError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  createGuestPolarOrder,
  createPolarDispute,
  createPolarOrder,
  grantPolarLicenseKey,
  revokePolarScope,
  setPolarCustomerExternalId,
} from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_DISPUTE_STATUS, POLAR_ORDER_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import {
  LICENSE_CHECKOUT_FIELD,
  LICENSE_LOG_EVENT,
  LICENSE_STATUS,
  LICENSE_TIER,
  LICENSE_WEBHOOK_EVENTS,
} from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { licenseWebhookHandlers } from "~/src/modules/license/license.webhooks"
import type { attachLicenseKey } from "~/src/modules/license/use-cases/attach-license-key"
import type { endLicenseOrder } from "~/src/modules/license/use-cases/end-license-order"
import type { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import type { restoreLicense } from "~/src/modules/license/use-cases/restore-license"
import type { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import type { sendUnmatchedOrderAlert } from "~/src/modules/license/use-cases/send-unmatched-order-alert"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "018f2b9c-0000-7000-8000-000000000005"
const UNKNOWN_PRODUCT_ID = "00000000-0000-4000-8000-00000000ffff"
const DELETED_USER_ID = "018f2b9c-0000-7000-8000-0000000000de"
const ORDERED_AT = "2026-09-24T10:00:00.000Z"
const BUYER_EMAIL = "buyer@example.test"
const GUEST = { email: "guest@example.test", name: "Guest Buyer" }

const useCaseMocks = vi.hoisted(() => ({
  attachLicenseKey: vi.fn<typeof attachLicenseKey>(),
  endLicenseOrder: vi.fn<typeof endLicenseOrder>(),
  grantLicense: vi.fn<typeof grantLicense>(),
  restoreLicense: vi.fn<typeof restoreLicense>(),
  sendPurchaseConfirmationEmail: vi.fn<typeof sendPurchaseConfirmationEmail>(),
  sendUnmatchedOrderAlert: vi.fn<typeof sendUnmatchedOrderAlert>(),
}))

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("~/src/modules/license/use-cases/attach-license-key"), () => ({
  attachLicenseKey: useCaseMocks.attachLicenseKey,
}))

vi.mock(import("~/src/modules/license/use-cases/end-license-order"), () => ({ endLicenseOrder: useCaseMocks.endLicenseOrder }))

vi.mock(import("~/src/modules/license/use-cases/grant-license"), () => ({ grantLicense: useCaseMocks.grantLicense }))

vi.mock(import("~/src/modules/license/use-cases/restore-license"), () => ({ restoreLicense: useCaseMocks.restoreLicense }))

vi.mock(import("~/src/modules/license/use-cases/send-purchase-confirmation-email"), () => ({
  sendPurchaseConfirmationEmail: useCaseMocks.sendPurchaseConfirmationEmail,
}))

vi.mock(import("~/src/modules/license/use-cases/send-unmatched-order-alert"), () => ({
  sendUnmatchedOrderAlert: useCaseMocks.sendUnmatchedOrderAlert,
}))

const orderPayload = ({
  externalId,
  productId = null,
  status = POLAR_ORDER_STATUS.PAID,
}: { readonly externalId?: string; readonly productId?: string | null; readonly status?: models.OrderStatus } = {}) => ({
  data: {
    created_at: ORDERED_AT,
    currency: "usd",
    customer: { email: BUYER_EMAIL, external_id: externalId, name: "Buyer" },
    customer_id: "cus_1",
    id: "ord_1",
    invoice_number: "SAASYLAND-0001",
    metadata: {},
    product_id: productId,
    status,
    total_amount: 39_900,
  },
})

const LICENSE_KEY_GRANT = { license_key_id: "lk_1" }
const paidWith = (customFieldData: models.Order["custom_field_data"]) => {
  const { data } = orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })

  return { data: { ...data, custom_field_data: customFieldData } }
}

const WITHOUT_CONSENT = [
  { fields: undefined, order: "an order without custom fields" },
  { fields: {}, order: "an order without the consent field" },
  { fields: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: false }, order: "an order whose consent box was left empty" },
  { fields: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: null }, order: "an order whose consent field is empty" },
  { fields: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: "true" }, order: "an order whose consent field holds text" },
  { fields: { consent: true }, order: "an order whose only checked box is another field" },
]

const grantPayload = ({
  externalId,
  properties,
}: {
  readonly externalId?: string
  readonly properties: models.BenefitGrantWebhook["properties"]
}) => ({
  data: { customer: { external_id: externalId }, id: "grant_1", order_id: "ord_1", properties },
})

const resetUseCases = (): void => {
  useCaseMocks.attachLicenseKey.mockClear()
  useCaseMocks.endLicenseOrder.mockClear()
  useCaseMocks.grantLicense.mockClear()
  useCaseMocks.restoreLicense.mockClear()
  useCaseMocks.sendPurchaseConfirmationEmail.mockReset()
  useCaseMocks.sendUnmatchedOrderAlert.mockReset()
}

const guestOrder = () => createGuestPolarOrder({ ...GUEST, productId: env.POLAR_PRODUCT_ID_AGENCY })

beforeEach(async () => {
  await db.delete(license)
  await db.delete(revokedLicenseOrder)
  await db.delete(user)
  await db.insert(user).values({ email: BUYER_EMAIL, id: USER_ID, name: "Buyer" })
})

describe("license webhooks on paid orders", () => {
  it("grants the tier the buyer paid for, then confirms the purchase to the account's address", async () => {
    expect.hasAssertions()
    resetUseCases()
    const paid = orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_COMPLETE })

    await licenseWebhookHandlers.onOrderPaid(paid)

    expect(useCaseMocks.grantLicense).toHaveBeenCalledWith({
      polarCustomerId: "cus_1",
      polarOrderId: "ord_1",
      purchaseCreatedAt: new Date("2026-09-24T10:00:00Z"),
      tier: LICENSE_TIER.COMPLETE,
      userId: USER_ID,
      withdrawalConsentAt: undefined,
    })
    expect(useCaseMocks.sendPurchaseConfirmationEmail).toHaveBeenCalledExactlyOnceWith({
      order: paid.data,
      recipient: { email: BUYER_EMAIL, id: USER_ID },
      tier: LICENSE_TIER.COMPLETE,
      withdrawalConsent: false,
    })
    expect(useCaseMocks.grantLicense).toHaveBeenCalledBefore(useCaseMocks.sendPurchaseConfirmationEmail)
  })

  it("records the buyer's consent to immediate delivery at the time of the order and confirms it by email", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onOrderPaid(paidWith({ [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true }))

    expect(useCaseMocks.grantLicense).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ purchaseCreatedAt: new Date(ORDERED_AT), withdrawalConsentAt: new Date(ORDERED_AT) }),
    )
    expect(useCaseMocks.sendPurchaseConfirmationEmail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ withdrawalConsent: true }))
  })

  it.each(WITHOUT_CONSENT)("records no consent for $order and confirms the statutory withdrawal instead", async ({ fields }) => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onOrderPaid(paidWith(fields))

    expect(useCaseMocks.grantLicense).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ withdrawalConsentAt: undefined }))
    expect(useCaseMocks.sendPurchaseConfirmationEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ withdrawalConsent: false }),
    )
  })

  it("fails the delivery when the confirmation cannot be sent, after granting the licence, so Polar retries it", async () => {
    expect.hasAssertions()
    resetUseCases()
    const failure = new Error("Resend is unavailable")
    useCaseMocks.sendPurchaseConfirmationEmail.mockRejectedValueOnce(failure)

    await expect(
      licenseWebhookHandlers.onOrderPaid(orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })),
    ).rejects.toBe(failure)

    expect(useCaseMocks.grantLicense).toHaveBeenCalledOnce()
  })

  it("grants and confirms nothing for an order that was refunded or revoked before its payment arrived", async () => {
    expect.hasAssertions()
    resetUseCases()
    await db.insert(revokedLicenseOrder).values({ polarOrderId: "ord_1", userId: USER_ID })

    await licenseWebhookHandlers.onOrderPaid(orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE }))

    expect(useCaseMocks.grantLicense).not.toHaveBeenCalled()
    expect(useCaseMocks.sendPurchaseConfirmationEmail).not.toHaveBeenCalled()
  })

  it.each([
    { order: "a product this app does not sell", payload: orderPayload({ externalId: USER_ID, productId: UNKNOWN_PRODUCT_ID }) },
    { order: "no product and no buyer", payload: orderPayload() },
  ])("ignores a paid order for $order, without a log or an alert", async ({ payload }) => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error")

    await licenseWebhookHandlers.onOrderPaid(payload)

    expect(consoleError).not.toHaveBeenCalled()
    expect(useCaseMocks.grantLicense).not.toHaveBeenCalled()
    expect(useCaseMocks.sendPurchaseConfirmationEmail).not.toHaveBeenCalled()
    expect(useCaseMocks.sendUnmatchedOrderAlert).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })
})

describe("license webhooks on paid orders that match no account", () => {
  it("logs the order and alerts the site's contact address, granting nothing", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const paid = guestOrder()

    await licenseWebhookHandlers.onOrderPaid({ data: paid })

    expect(consoleError).toHaveBeenCalledExactlyOnceWith({ event: LICENSE_LOG_EVENT.ORDER_WITHOUT_ACCOUNT, orderId: paid.id })
    expect(useCaseMocks.sendUnmatchedOrderAlert).toHaveBeenCalledExactlyOnceWith({ order: paid, tier: LICENSE_TIER.AGENCY })
    expect(useCaseMocks.grantLicense).not.toHaveBeenCalled()
    expect(useCaseMocks.sendPurchaseConfirmationEmail).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it("fails the delivery when the alert cannot be sent, so Polar retries it", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const failure = new Error("Resend is unavailable")
    useCaseMocks.sendUnmatchedOrderAlert.mockRejectedValueOnce(failure)

    await expect(licenseWebhookHandlers.onOrderPaid({ data: guestOrder() })).rejects.toBe(failure)

    expect(useCaseMocks.grantLicense).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it("grants the licence from a redelivered event once the Polar customer is linked to an account", async () => {
    expect.hasAssertions()
    resetUseCases()
    const paid = guestOrder()
    setPolarCustomerExternalId({ customerId: paid.customer_id, externalId: USER_ID })

    await licenseWebhookHandlers.onOrderPaid({ data: paid })

    expect(paid.customer.external_id).toBeNull()
    expect(useCaseMocks.grantLicense).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ polarOrderId: paid.id, tier: LICENSE_TIER.AGENCY, userId: USER_ID }),
    )
    expect(useCaseMocks.sendPurchaseConfirmationEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ order: paid, recipient: { email: BUYER_EMAIL, id: USER_ID }, tier: LICENSE_TIER.AGENCY }),
    )
    expect(useCaseMocks.sendUnmatchedOrderAlert).not.toHaveBeenCalled()
  })
})

describe("license webhooks on keys, refunds and revocations", () => {
  it("attaches a key from a license benefit grant", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onBenefitGrantCreated(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.attachLicenseKey).toHaveBeenCalledWith({ polarLicenseKeyId: "lk_1", polarOrderId: "ord_1", userId: USER_ID })
  })

  it("ignores a grant for a benefit that carries no license key", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onBenefitGrantCreated(grantPayload({ externalId: USER_ID, properties: {} }))

    expect(useCaseMocks.attachLicenseKey).not.toHaveBeenCalled()
  })

  it.each([
    { grant: "carries no licence key", payload: grantPayload({ externalId: USER_ID, properties: {} }) },
    {
      grant: "belongs to no order",
      payload: { data: { ...grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }).data, order_id: null } },
    },
  ])("changes no licence when a grant that $grant is created or revoked", async ({ payload }) => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onBenefitGrantCreated(payload)
    await licenseWebhookHandlers.onBenefitGrantRevoked(payload)

    expect(useCaseMocks.attachLicenseKey).not.toHaveBeenCalled()
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
  })

  it("logs a license grant it cannot tie to a buyer", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const grant = grantPolarLicenseKey({ order: guestOrder() })

    await licenseWebhookHandlers.onBenefitGrantCreated({ data: grant })

    expect(consoleError).toHaveBeenCalledExactlyOnceWith({
      event: LICENSE_LOG_EVENT.GRANT_WITHOUT_ACCOUNT,
      grantId: grant.id,
      orderId: grant.order_id,
    })
    expect(useCaseMocks.attachLicenseKey).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it("attaches the key from a redelivered grant once the Polar customer is linked to an account", async () => {
    expect.hasAssertions()
    resetUseCases()
    const paid = guestOrder()
    const grant = grantPolarLicenseKey({ order: paid })
    setPolarCustomerExternalId({ customerId: paid.customer_id, externalId: USER_ID })

    await licenseWebhookHandlers.onBenefitGrantCreated({ data: grant })

    expect(grant.customer.external_id).toBeNull()
    expect(useCaseMocks.attachLicenseKey).toHaveBeenCalledExactlyOnceWith({
      polarLicenseKeyId: grant.properties.license_key_id,
      polarOrderId: paid.id,
      userId: USER_ID,
    })
  })

  it("ends the order's licence as refunded when the order is fully refunded and as revoked when its grant is revoked", async () => {
    expect.hasAssertions()
    resetUseCases()
    const recipient = { email: BUYER_EMAIL, id: USER_ID }

    await licenseWebhookHandlers.onOrderRefunded(
      orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE, status: POLAR_ORDER_STATUS.REFUNDED }),
    )
    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.endLicenseOrder.mock.calls).toStrictEqual([
      [{ polarOrderId: "ord_1", recipient, status: LICENSE_STATUS.REFUNDED }],
      [{ polarOrderId: "ord_1", recipient, status: LICENSE_STATUS.REVOKED }],
    ])
  })

  it("keeps the license when an order is only partially refunded", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onOrderRefunded(
      orderPayload({ externalId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE, status: POLAR_ORDER_STATUS.PARTIALLY_REFUNDED }),
    )

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it.each([
    {
      order: "a product this app does not sell",
      payload: orderPayload({ externalId: USER_ID, productId: UNKNOWN_PRODUCT_ID, status: POLAR_ORDER_STATUS.REFUNDED }),
    },
    { order: "no product", payload: orderPayload({ externalId: USER_ID, productId: null, status: POLAR_ORDER_STATUS.REFUNDED }) },
  ])("leaves the licence alone when an order for $order is refunded", async ({ payload }) => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onOrderRefunded(payload)

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it("leaves anonymous revocations alone", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onOrderRefunded(
      orderPayload({ productId: env.POLAR_PRODUCT_ID_CORE, status: POLAR_ORDER_STATUS.REFUNDED }),
    )
    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it("alerts about a paid order of an account that no longer exists and acknowledges its other events without touching licenses", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const paid = createPolarOrder({ externalCustomerId: DELETED_USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })
    const grant = grantPolarLicenseKey({ order: paid })

    await licenseWebhookHandlers.onOrderPaid({ data: paid })
    await licenseWebhookHandlers.onBenefitGrantCreated({ data: grant })
    await licenseWebhookHandlers.onOrderRefunded({ data: { ...paid, status: POLAR_ORDER_STATUS.REFUNDED } })
    await licenseWebhookHandlers.onBenefitGrantRevoked({ data: grant })

    expect(useCaseMocks.sendUnmatchedOrderAlert).toHaveBeenCalledExactlyOnceWith({ order: paid, tier: LICENSE_TIER.CORE })
    expect(useCaseMocks.grantLicense).not.toHaveBeenCalled()
    expect(useCaseMocks.sendPurchaseConfirmationEmail).not.toHaveBeenCalled()
    expect(useCaseMocks.attachLicenseKey).not.toHaveBeenCalled()
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    expect(consoleError.mock.calls).toStrictEqual([
      [{ event: LICENSE_LOG_EVENT.ORDER_WITHOUT_ACCOUNT, orderId: paid.id }],
      [{ event: LICENSE_LOG_EVENT.GRANT_WITHOUT_ACCOUNT, grantId: grant.id, orderId: grant.order_id }],
    ])
    consoleError.mockRestore()
  })
})

const disputedOrder = () =>
  createPolarOrder({ externalCustomerId: USER_ID, overrides: { id: "ord_1" }, productId: env.POLAR_PRODUCT_ID_CORE })

describe("license webhooks on keys revoked after a payment dispute", () => {
  it("keeps the licence and gives back the key when Polar revoked it after a dispute the seller won", async () => {
    expect.hasAssertions()
    resetUseCases()
    createPolarDispute({ orderId: disputedOrder().id, status: POLAR_DISPUTE_STATUS.WON })

    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.restoreLicense).toHaveBeenCalledExactlyOnceWith({ polarOrderId: "ord_1", userId: USER_ID })
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it("ends the licence and tells the buyer when the latest dispute on the order was lost", async () => {
    expect.hasAssertions()
    resetUseCases()
    const { id } = disputedOrder()
    createPolarDispute({ fields: { created_at: "2026-11-01T10:00:00.000Z" }, orderId: id, status: POLAR_DISPUTE_STATUS.WON })
    createPolarDispute({ fields: { created_at: "2026-11-20T10:00:00.000Z" }, orderId: id, status: POLAR_DISPUTE_STATUS.LOST })

    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.endLicenseOrder).toHaveBeenCalledExactlyOnceWith({
      polarOrderId: id,
      recipient: { email: BUYER_EMAIL, id: USER_ID },
      status: LICENSE_STATUS.REVOKED,
    })
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
  })

  it("keeps the licence when a dispute the seller won closed and a newer one on the order is still open", async () => {
    expect.hasAssertions()
    resetUseCases()
    const { id } = disputedOrder()
    createPolarDispute({ fields: { created_at: "2026-11-01T10:00:00.000Z" }, orderId: id, status: POLAR_DISPUTE_STATUS.WON })
    createPolarDispute({ fields: { created_at: "2026-11-20T10:00:00.000Z" }, orderId: id, status: POLAR_DISPUTE_STATUS.NEEDS_RESPONSE })

    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.restoreLicense).toHaveBeenCalledExactlyOnceWith({ polarOrderId: id, userId: USER_ID })
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it("revokes the licence as before and logs why while the token cannot list disputes", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    createPolarDispute({ orderId: disputedOrder().id, status: POLAR_DISPUTE_STATUS.WON })
    revokePolarScope(POLAR_SCOPE.DISPUTES)

    await licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT }))

    expect(useCaseMocks.endLicenseOrder).toHaveBeenCalledOnce()
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledExactlyOnceWith({
      event: LICENSE_LOG_EVENT.DISPUTES_SCOPE_MISSING,
      orderId: "ord_1",
      scope: POLAR_SCOPE.DISPUTES,
    })
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR_SCOPE.DISPUTES} scope`)])
    consoleError.mockRestore()
  })

  it("fails, so Polar delivers the revocation again, when the disputes cannot be read for another reason", async () => {
    expect.hasAssertions()
    resetUseCases()
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("fetch failed"))),
    )

    await expect(
      licenseWebhookHandlers.onBenefitGrantRevoked(grantPayload({ externalId: USER_ID, properties: LICENSE_KEY_GRANT })),
    ).rejects.toThrow(PolarNetworkError)

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

const ENDED_BY_DISPUTE = { polarOrderId: "ord_1", recipient: { email: BUYER_EMAIL, id: USER_ID }, status: LICENSE_STATUS.REVOKED }

const RESTORED = { polarOrderId: "ord_1", userId: USER_ID }

const disputePayload = ({ externalId, status }: { readonly externalId?: string; readonly status: models.DisputeStatus }) => ({
  data: { customer: { external_id: externalId }, order_id: "ord_1", status },
})

describe("license webhooks on Polar's dispute events", () => {
  it.each([
    { event: LICENSE_WEBHOOK_EVENTS.onDisputeCreated, handler: licenseWebhookHandlers.onDisputeCreated },
    { event: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, handler: licenseWebhookHandlers.onDisputeUpdated },
  ])("restores the licence of the order when $event says the seller won", async ({ handler }) => {
    expect.hasAssertions()
    resetUseCases()

    await handler(disputePayload({ externalId: USER_ID, status: POLAR_DISPUTE_STATUS.WON }))

    expect(useCaseMocks.restoreLicense).toHaveBeenCalledExactlyOnceWith({ polarOrderId: "ord_1", userId: USER_ID })
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
  })

  it("ends the licence of the order and tells the buyer when the dispute was lost", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ externalId: USER_ID, status: POLAR_DISPUTE_STATUS.LOST }))

    expect(useCaseMocks.endLicenseOrder).toHaveBeenCalledExactlyOnceWith({
      polarOrderId: "ord_1",
      recipient: { email: BUYER_EMAIL, id: USER_ID },
      status: LICENSE_STATUS.REVOKED,
    })
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
  })

  it.each([
    {
      ended: [[ENDED_BY_DISPUTE]],
      event: POLAR_DISPUTE_STATUS.WON,
      newest: POLAR_DISPUTE_STATUS.LOST,
      older: POLAR_DISPUTE_STATUS.WON,
      restored: [],
    },
    {
      ended: [],
      event: POLAR_DISPUTE_STATUS.LOST,
      newest: POLAR_DISPUTE_STATUS.WON,
      older: POLAR_DISPUTE_STATUS.LOST,
      restored: [[RESTORED]],
    },
  ])(
    "applies the newest closed dispute Polar lists, $newest, when a late event says $event",
    async ({ ended, event, newest, older, restored }) => {
      expect.hasAssertions()
      resetUseCases()
      const { id } = disputedOrder()
      createPolarDispute({ fields: { created_at: "2026-11-01T10:00:00.000Z" }, orderId: id, status: older })
      createPolarDispute({ fields: { created_at: "2026-11-20T10:00:00.000Z" }, orderId: id, status: newest })

      await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ externalId: USER_ID, status: event }))

      expect(useCaseMocks.endLicenseOrder.mock.calls).toStrictEqual(ended)
      expect(useCaseMocks.restoreLicense.mock.calls).toStrictEqual(restored)
    },
  )

  it("acts on the outcome the event carries while the token cannot list disputes", async () => {
    expect.hasAssertions()
    resetUseCases()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    createPolarDispute({ orderId: disputedOrder().id, status: POLAR_DISPUTE_STATUS.LOST })
    revokePolarScope(POLAR_SCOPE.DISPUTES)

    await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ externalId: USER_ID, status: POLAR_DISPUTE_STATUS.WON }))

    expect(useCaseMocks.restoreLicense).toHaveBeenCalledExactlyOnceWith({ polarOrderId: "ord_1", userId: USER_ID })
    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    expect(consoleError).toHaveBeenCalledOnce()
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR_SCOPE.DISPUTES} scope`)])
    consoleError.mockRestore()
  })

  it.each([
    POLAR_DISPUTE_STATUS.EARLY_WARNING,
    POLAR_DISPUTE_STATUS.NEEDS_RESPONSE,
    POLAR_DISPUTE_STATUS.UNDER_REVIEW,
    POLAR_DISPUTE_STATUS.PREVENTED,
  ])("leaves the licence alone while a dispute is %s", async (status) => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ externalId: USER_ID, status }))

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
  })

  it("leaves the licences alone when the disputed customer has no account", async () => {
    expect.hasAssertions()
    resetUseCases()

    await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ status: POLAR_DISPUTE_STATUS.LOST }))
    await licenseWebhookHandlers.onDisputeUpdated(disputePayload({ status: POLAR_DISPUTE_STATUS.WON }))

    expect(useCaseMocks.endLicenseOrder).not.toHaveBeenCalled()
    expect(useCaseMocks.restoreLicense).not.toHaveBeenCalled()
  })
})
