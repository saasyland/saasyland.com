import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { type PolarProduct, polarCustomer, polarOrder, polarSubscription, signedPolarWebhook } from "~/src/platform/testing/lib/polar"
import { executeQuery } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import {
  createGuestPolarOrder,
  createPolarOrder,
  grantPolarLicenseKey,
  polarLicenseKeyOf,
  setPolarCustomerExternalId,
} from "~/src/platform/testing/mocks/polar"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS, POLAR_RECURRING_INTERVAL, POLAR_SUBSCRIPTION_STATUS } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { LICENSE_EMAIL_PURPOSE, LICENSE_STATUS, LICENSE_TIER, LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { order } from "~/src/modules/order/order.schema"
import { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { subscription } from "~/src/modules/subscription/subscription.schema"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/modules/order/use-cases/record-order"), async (importOriginal) => {
  const actual = await importOriginal()

  return { recordOrder: vi.fn<typeof actual.recordOrder>(actual.recordOrder) }
})

const WEBHOOKS_URL = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, TEST_APP_URL)

const ONE_TIME = {
  id: "product-one-time",
  name: "One-time product",
  price: { amount: 9900, currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: null,
} as const satisfies PolarProduct

const MONTHLY = {
  id: "product-monthly",
  name: "Monthly plan",
  price: { amount: 1900, currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: POLAR_RECURRING_INTERVAL.MONTH,
} as const satisfies PolarProduct

const CHANGE_DELAY_MS = MILLISECONDS_PER_MINUTE

const deliver = async ({
  data,
  type,
}: {
  readonly data: models.Order | models.Subscription
  readonly type: models.WebhookEventType
}): Promise<number> => {
  const { body, headers } = signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type })
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: "POST" }))

  return response.status
}

const changedLater = (createdAt: string): string => new Date(Date.parse(createdAt) + CHANGE_DELAY_MS).toISOString()

const post = async ({ body, headers }: ReturnType<typeof signedPolarWebhook>): Promise<number> => {
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: "POST" }))

  return response.status
}

const paidLicenseOrder = async () => {
  const buyer = await signUpAndVerify()
  const paid = createPolarOrder({ externalCustomerId: buyer.userId, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE] })
  const delivery = signedPolarWebhook({ data: paid, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })

  return { buyer, delivery, paid }
}

const licencesOf = (userId: string) => db.select().from(license).where(eq(license.userId, userId))

const copiesOf = (userId: string) => db.select().from(order).where(eq(order.userId, userId))

const emailsOf = ({ purpose, recipient }: { readonly purpose: string; readonly recipient: string }) =>
  getSentEmails(recipient).filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true)

const confirmationsTo = (recipient: string) => emailsOf({ purpose: LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION, recipient })

const unlicensedOrderIds = async (admin: { readonly headers: Headers }): Promise<string[]> => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn/license`, { headers: admin.headers }))
  const { rows } = await executeQuery(unlicensedOrdersQuery)

  return rows.map(({ id }) => id)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the copies of Polar's orders and subscriptions, through Polar's webhook endpoint", () => {
  it("copies an order that Polar creates for an account and updates the copy when Polar changes the order", async () => {
    const buyer = await signUpAndVerify()
    const placed = polarOrder({
      checkoutId: null,
      customer: polarCustomer({ externalId: buyer.userId, organizationId: env.POLAR_ORGANIZATION_ID }),
      metadata: {},
      product: ONE_TIME,
      status: POLAR_ORDER_STATUS.PENDING,
    })

    await expect(deliver({ data: placed, type: POLAR_WEBHOOK_EVENT.ORDER_CREATED })).resolves.toBe(HTTP_STATUS.OK)
    await expect(db.select().from(order).where(eq(order.id, placed.id))).resolves.toMatchObject([
      { productId: ONE_TIME.id, status: POLAR_ORDER_STATUS.PENDING, userId: buyer.userId },
    ])

    const voided = { ...placed, modified_at: changedLater(placed.created_at), status: POLAR_ORDER_STATUS.VOID }

    await expect(deliver({ data: voided, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED })).resolves.toBe(HTTP_STATUS.OK)
    await expect(db.select().from(order).where(eq(order.id, placed.id))).resolves.toMatchObject([
      { status: POLAR_ORDER_STATUS.VOID, userId: buyer.userId },
    ])
  })

  it("copies a subscription that Polar creates for an account and updates the copy when Polar changes the subscription", async () => {
    const subscriber = await signUpAndVerify()
    const started = polarSubscription({
      customer: polarCustomer({ externalId: subscriber.userId, organizationId: env.POLAR_ORGANIZATION_ID }),
      product: MONTHLY,
      status: POLAR_SUBSCRIPTION_STATUS.ACTIVE,
    })

    await expect(deliver({ data: started, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_CREATED })).resolves.toBe(HTTP_STATUS.OK)
    await expect(db.select().from(subscription).where(eq(subscription.id, started.id))).resolves.toMatchObject([
      { cancelAtPeriodEnd: false, productName: MONTHLY.name, status: POLAR_SUBSCRIPTION_STATUS.ACTIVE, userId: subscriber.userId },
    ])

    const canceled = { ...started, cancel_at_period_end: true, modified_at: changedLater(started.created_at) }

    await expect(deliver({ data: canceled, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED })).resolves.toBe(HTTP_STATUS.OK)
    await expect(db.select().from(subscription).where(eq(subscription.id, started.id))).resolves.toMatchObject([
      { cancelAtPeriodEnd: true, status: POLAR_SUBSCRIPTION_STATUS.ACTIVE, userId: subscriber.userId },
    ])
  })
})

describe("one paid licence order for the licence and the copy of the order", () => {
  it("grants the licence and copies the order from a single order.paid", async () => {
    const { buyer, delivery, paid } = await paidLicenseOrder()

    await expect(post(delivery)).resolves.toBe(HTTP_STATUS.OK)

    await expect(licencesOf(buyer.userId)).resolves.toMatchObject([
      { polarOrderId: paid.id, status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE },
    ])
    await expect(copiesOf(buyer.userId)).resolves.toMatchObject([
      { id: paid.id, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.COMPLETE], status: POLAR_ORDER_STATUS.PAID },
    ])
  })

  it("answers 500 when the copy fails, so Polar delivers the event again, and every delivery after it leaves one licence and one copy", async () => {
    const { buyer, delivery, paid } = await paidLicenseOrder()
    vi.mocked(recordOrder).mockRejectedValueOnce(new Error("D1 is unavailable"))
    vi.spyOn(console, "error").mockReturnValue()

    await expect(post(delivery)).resolves.toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR)
    await expect(copiesOf(buyer.userId)).resolves.toStrictEqual([])

    await expect(post(delivery)).resolves.toBe(HTTP_STATUS.OK)

    const [granted] = await licencesOf(buyer.userId)
    const [copied] = await copiesOf(buyer.userId)

    expect(granted).toMatchObject({ polarOrderId: paid.id, status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE })
    expect(copied).toMatchObject({ id: paid.id, status: POLAR_ORDER_STATUS.PAID })

    await expect(post(delivery)).resolves.toBe(HTTP_STATUS.OK)
    await expect(licencesOf(buyer.userId)).resolves.toStrictEqual([granted])

    const copies = await copiesOf(buyer.userId)
    const [copy] = copies

    expect(copies).toStrictEqual([{ ...copied, updatedAt: copy?.updatedAt }])
    expect(confirmationsTo(buyer.account.email)).toHaveLength(1)
  })
})

describe("a paid licence order whose customer matches no account", () => {
  it("alerts the site's contact address and lists the order, then grants the licence once the customer is linked and the events are redelivered", async () => {
    vi.spyOn(console, "error").mockReturnValue()
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const paid = createGuestPolarOrder({
      email: "guest@example.test",
      name: "Guest Buyer",
      productId: POLAR_PRODUCT_IDS[LICENSE_TIER.AGENCY],
    })
    const grant = grantPolarLicenseKey({ order: paid })
    const orderPaid = signedPolarWebhook({ data: paid, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    const grantCreated = signedPolarWebhook({
      data: grant,
      secret: env.POLAR_WEBHOOK_SECRET,
      type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated,
    })

    await expect(post(orderPaid)).resolves.toBe(HTTP_STATUS.OK)
    await expect(post(grantCreated)).resolves.toBe(HTTP_STATUS.OK)

    expect(emailsOf({ purpose: LICENSE_EMAIL_PURPOSE.UNMATCHED_ORDER_ALERT, recipient: CONTACT_EMAIL })).toHaveLength(1)
    await expect(unlicensedOrderIds(admin)).resolves.toStrictEqual([paid.id])

    const buyer = await signUpAndVerify()
    setPolarCustomerExternalId({ customerId: paid.customer_id, externalId: buyer.userId })

    await expect(post(orderPaid)).resolves.toBe(HTTP_STATUS.OK)
    await expect(post(grantCreated)).resolves.toBe(HTTP_STATUS.OK)

    await expect(licencesOf(buyer.userId)).resolves.toMatchObject([
      { key: polarLicenseKeyOf(grant).key, polarOrderId: paid.id, status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.AGENCY },
    ])
    expect(confirmationsTo(buyer.account.email)).toHaveLength(1)
    expect(emailsOf({ purpose: LICENSE_EMAIL_PURPOSE.UNMATCHED_ORDER_ALERT, recipient: CONTACT_EMAIL })).toHaveLength(1)
    await expect(unlicensedOrderIds(admin)).resolves.toStrictEqual([])
  })
})
