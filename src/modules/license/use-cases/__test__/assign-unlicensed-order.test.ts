import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { PolarProduct } from "~/src/platform/testing/lib/polar"
import { executeMutation } from "~/src/platform/testing/lib/query"
import {
  createGuestPolarOrder,
  createPolarOrder,
  grantPolarLicenseKey,
  polarLicenseKeyOf,
  refundPolarOrder,
  revokePolarScope,
  seedPolarCatalogue,
  setPolarCustomerExternalId,
} from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { LICENSE_ASSIGNMENT_REFUSAL, LICENSE_EMAIL_PURPOSE, LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"
import { user } from "~/src/modules/user/user.schema"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000a1"
const BUYER_ID = "01900000-0000-7000-8000-0000000000a2"
const OTHER_ID = "01900000-0000-7000-8000-0000000000a3"
const BUYER = { email: "buyer@example.test", name: "Buyer" }
const GUEST = { email: "guest@example.test", name: "Guest Buyer" }
const EARLIER = new Date("2026-01-01T00:00:00.000Z")
const LATER = new Date("2099-01-01T00:00:00.000Z")

const KIT: PolarProduct = {
  id: "00000000-0000-4000-8000-0000000000a9",
  name: "Starter kit",
  price: { amount: 4900, currency: "usd" },
  recurringInterval: null,
}

const assign = ({ orderId, userId = BUYER_ID }: { readonly orderId: string; readonly userId?: string }) =>
  executeMutation({ options: assignUnlicensedOrderMutation, variables: { orderId, userId } })

const guestOrder = (productId: string = env.POLAR_PRODUCT_ID_CORE) => createGuestPolarOrder({ ...GUEST, productId })

const heldLicense = async (userId = BUYER_ID) => {
  const [row] = await db.select().from(license).where(eq(license.userId, userId))

  return row
}

const holdLicense = (fields: Partial<typeof license.$inferInsert>) =>
  db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_held",
    polarOrderId: "ord_held",
    purchaseCreatedAt: EARLIER,
    tier: LICENSE_TIER.COMPLETE,
    userId: BUYER_ID,
    ...fields,
  })

const confirmations = (recipient: string) =>
  getSentEmails(recipient).filter(
    ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`) === true,
  )

const linkedAccount = async (orderId: string) => {
  const { customer } = await polar.orders.get(orderId)

  return customer.external_id
}

const auditEntries = () => db.select({ action: auditLog.action, actorId: auditLog.actorId, targetId: auditLog.targetId }).from(auditLog)

const signIn = (role: string = ROLE_CODES.ADMIN): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId: ADMIN_ID }))
}

beforeEach(async () => {
  await db.delete(auditLog)
  await db.delete(revokedLicenseOrder)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values([
    { ...BUYER, id: BUYER_ID },
    { email: "other@example.test", id: OTHER_ID, name: "Other" },
  ])
  signIn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("assignUnlicensedOrder", () => {
  it("links the order's Polar customer to the account, grants the licence with the key Polar issued and confirms the purchase", async () => {
    const order = guestOrder()
    const { key, id: licenseKeyId } = polarLicenseKeyOf(grantPolarLicenseKey({ order }))

    await expect(assign({ orderId: order.id })).resolves.toStrictEqual({ account: BUYER })

    await expect(linkedAccount(order.id)).resolves.toBe(BUYER_ID)
    await expect(heldLicense()).resolves.toMatchObject({
      key,
      polarCustomerId: order.customer_id,
      polarLicenseKeyId: licenseKeyId,
      polarOrderId: order.id,
      purchaseCreatedAt: new Date(order.created_at),
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.CORE,
      withdrawalConsentAt: null,
    })
    expect(confirmations(BUYER.email)).toHaveLength(1)
    expect(getSentEmails(GUEST.email)).toStrictEqual([])
    await expect(auditEntries()).resolves.toStrictEqual([
      { action: AUDIT_LOG_ACTION.ASSIGN_LICENSE, actorId: ADMIN_ID, targetId: order.id },
    ])
  })

  it("grants the licence without a key while Polar has not issued one, so the later benefit grant can attach it", async () => {
    const order = guestOrder()

    await assign({ orderId: order.id })

    await expect(heldLicense()).resolves.toMatchObject({
      key: null,
      polarLicenseKeyId: null,
      polarOrderId: order.id,
      status: LICENSE_STATUS.ACTIVE,
    })
  })

  it("keeps a customer that already names the account, and picks the key of this order among the customer's grants", async () => {
    const earlier = createPolarOrder({ externalCustomerId: BUYER_ID, productId: env.POLAR_PRODUCT_ID_AGENCY })
    grantPolarLicenseKey({ order: earlier })
    const order = createPolarOrder({ externalCustomerId: BUYER_ID, productId: env.POLAR_PRODUCT_ID_COMPLETE })
    const { key } = polarLicenseKeyOf(grantPolarLicenseKey({ order }))

    await assign({ orderId: order.id })

    await expect(heldLicense()).resolves.toMatchObject({ key, polarOrderId: order.id, tier: LICENSE_TIER.COMPLETE })
  })

  it("replaces an older licence that is no longer active", async () => {
    await holdLicense({ status: LICENSE_STATUS.REFUNDED })
    const order = guestOrder()

    await assign({ orderId: order.id })

    await expect(heldLicense()).resolves.toMatchObject({ polarOrderId: order.id, status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.CORE })
  })

  it("finishes an assignment that stopped half way, without a second confirmation", async () => {
    const order = guestOrder()
    grantPolarLicenseKey({ order })
    await assign({ orderId: order.id })

    await assign({ orderId: order.id })

    expect(confirmations(BUYER.email)).toHaveLength(1)
    await expect(heldLicense()).resolves.toMatchObject({ polarOrderId: order.id, status: LICENSE_STATUS.ACTIVE })
  })

  it.each([
    { held: { status: LICENSE_STATUS.ACTIVE }, when: "the account holds an active licence from another order" },
    { held: { purchaseCreatedAt: LATER, status: LICENSE_STATUS.REVOKED }, when: "the account holds a newer licence" },
  ])("refuses, and leaves Polar and the licence alone, when $when", async ({ held }) => {
    await holdLicense(held)
    const order = guestOrder()

    await expect(assign({ orderId: order.id })).resolves.toStrictEqual({ refused: LICENSE_ASSIGNMENT_REFUSAL.ACCOUNT_LICENSED })

    await expect(linkedAccount(order.id)).resolves.toBeNull()
    await expect(heldLicense()).resolves.toMatchObject({ polarOrderId: "ord_held" })
    await expect(auditEntries()).resolves.toStrictEqual([])
  })

  it("refuses when Polar keeps the order's customer linked to another account", async () => {
    const order = guestOrder()
    setPolarCustomerExternalId({ customerId: order.customer_id, externalId: OTHER_ID })

    await expect(assign({ orderId: order.id })).resolves.toStrictEqual({ refused: LICENSE_ASSIGNMENT_REFUSAL.CUSTOMER_LINKED })

    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining("Customer external ID cannot be updated.")])
    await expect(heldLicense()).resolves.toBeUndefined()
  })

  it("refuses when the account already has another Polar customer", async () => {
    createPolarOrder({ externalCustomerId: BUYER_ID, productId: env.POLAR_PRODUCT_ID_AGENCY })
    const order = guestOrder()

    await expect(assign({ orderId: order.id })).resolves.toStrictEqual({ refused: LICENSE_ASSIGNMENT_REFUSAL.CUSTOMER_LINKED })

    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining("A customer with this external ID already exists.")])
    expect(confirmations(BUYER.email)).toStrictEqual([])
  })

  it("answers CONFLICT for an order that has been refunded", async () => {
    const order = guestOrder()
    refundPolarOrder({ amount: order.net_amount, orderId: order.id })

    await expect(assign({ orderId: order.id })).rejects.toThrow(ERROR_CODES.CONFLICT)
  })

  it("answers CONFLICT for an order whose licence was revoked, which grants nothing", async () => {
    const order = guestOrder()
    await db.insert(revokedLicenseOrder).values({ polarOrderId: order.id, userId: OTHER_ID })

    await expect(assign({ orderId: order.id })).rejects.toThrow(ERROR_CODES.CONFLICT)
    expect(confirmations(BUYER.email)).toStrictEqual([])
  })

  it.each([
    { order: () => guestOrder().id, userId: "01900000-0000-7000-8000-0000000000ff", what: "an account that does not exist" },
    { order: () => "00000000-0000-4000-8000-0000000000ef", userId: BUYER_ID, what: "an order Polar does not know" },
    { order: () => guestOrder(KIT.id).id, userId: BUYER_ID, what: "an order for a product that is not a licence" },
  ])("answers NOT_FOUND for $what", async ({ order, userId }) => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })

    await expect(assign({ orderId: order(), userId })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(auditEntries()).resolves.toStrictEqual([])
  })

  it.each([
    { scope: POLAR_SCOPE.ORDERS, what: "the order" },
    { scope: POLAR_SCOPE.CUSTOMERS_WRITE, what: "the customer" },
  ])("passes on any other refusal from Polar about $what", async ({ scope }) => {
    vi.spyOn(console, "error").mockReturnValue()
    const order = guestOrder()
    revokePolarScope(scope)

    await expect(assign({ orderId: order.id })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${scope} scope`)])
  })

  it("refuses an editor, who may not assign licences", async () => {
    signIn(ROLE_CODES.EDITOR)

    await expect(assign({ orderId: guestOrder().id })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
