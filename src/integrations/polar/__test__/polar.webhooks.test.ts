import { describe, expect, it, vi } from "vite-plus/test"

import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { POLAR_EVENT_HANDLERS, handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { ORDER } from "~/src/modules/order/order.constants"
import type { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { SUBSCRIPTION } from "~/src/modules/subscription/subscription.constants"
import type { recordSubscription } from "~/src/modules/subscription/use-cases/record-subscription"

import { polarCustomer, polarDiscount, polarOrder, polarProduct, polarSubscription } from "~/src/lib/testing/lib/polar"
import { seedPolarCatalogue, setPolarProductPrice } from "~/src/lib/testing/mocks/polar"

const recorders = vi.hoisted(() => ({
  recordOrder: vi.fn<typeof recordOrder>(),
  recordSubscription: vi.fn<typeof recordSubscription>(),
}))

vi.mock(import("~/src/modules/order/use-cases/record-order"), () => ({ recordOrder: recorders.recordOrder }))
vi.mock(import("~/src/modules/subscription/use-cases/record-subscription"), () => ({ recordSubscription: recorders.recordSubscription }))

const PRODUCT = {
  id: "product-billing",
  name: "Billing",
  price: { amount: 1500, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: POLAR.RECURRING_INTERVAL.YEAR,
} as const satisfies Testing["polarProduct"]

const CUSTOMER = polarCustomer({ externalId: "billing-customer", organizationId: "organization-billing" })

const PAID_ORDER = polarOrder({
  checkoutId: null,
  customer: CUSTOMER,
  metadata: {},
  product: PRODUCT,
  status: POLAR.ORDER_STATUS.PAID,
})

const ACTIVE_SUBSCRIPTION = polarSubscription({ customer: CUSTOMER, product: PRODUCT, status: POLAR.SUBSCRIPTION_STATUS.ACTIVE })

const SENT = { api_version: TESTING.POLAR_API_VERSION, timestamp: "2026-11-16T12:00:00.000Z" }

const [ORDERS, SUBSCRIPTIONS] = POLAR_EVENT_HANDLERS

const PRICES = POLAR_EVENT_HANDLERS.find(({ events }: Polar["eventHandler"]) => events.includes(POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED))

const NEW_PRICE = 1900

describe("Polar event dispatch", () => {
  it("hands an event only to the handlers that list it", async () => {
    await handlePolarEvent({ ...SENT, data: ACTIVE_SUBSCRIPTION, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED })

    expect(recorders.recordSubscription).toHaveBeenCalledExactlyOnceWith(ACTIVE_SUBSCRIPTION)
    expect(recorders.recordOrder).not.toHaveBeenCalled()

    await handlePolarEvent({ ...SENT, data: PAID_ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_CREATED })

    expect(recorders.recordOrder).toHaveBeenCalledExactlyOnceWith(PAID_ORDER)
    expect(recorders.recordSubscription).toHaveBeenCalledOnce()
  })

  it("rejects with every failure, so the plugin answers 500 and Polar retries", async () => {
    const mirror = new Error("mirror unavailable")
    recorders.recordOrder.mockRejectedValueOnce(mirror)

    await expect(handlePolarEvent({ ...SENT, data: PAID_ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED })).rejects.toStrictEqual(
      new AggregateError([mirror], `1 of 1 handlers failed on ${POLAR_WEBHOOK_EVENT.ORDER_UPDATED}`),
    )
  })
})

describe("the copies of Polar's orders and subscriptions", () => {
  it("listens to the events that create or change an order or a subscription, and to the payment and the refund that the licence takes too", () => {
    expect(ORDERS.events).toStrictEqual(ORDER.WEBHOOK_EVENTS)
    expect(ORDER.WEBHOOK_EVENTS).toStrictEqual([
      POLAR_WEBHOOK_EVENT.ORDER_CREATED,
      POLAR_WEBHOOK_EVENT.ORDER_PAID,
      POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
      POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
    ])
    expect(SUBSCRIPTIONS.events).toStrictEqual(SUBSCRIPTION.WEBHOOK_EVENTS)
    expect(SUBSCRIPTION.WEBHOOK_EVENTS).toStrictEqual([POLAR_WEBHOOK_EVENT.SUBSCRIPTION_CREATED, POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED])
  })

  it.each(ORDER.WEBHOOK_EVENTS)("records the order that %s carries", async (type) => {
    await ORDERS.handle({ ...SENT, data: PAID_ORDER, type })

    expect(recorders.recordOrder).toHaveBeenCalledExactlyOnceWith(PAID_ORDER)
    expect(recorders.recordSubscription).not.toHaveBeenCalled()
  })

  it.each(SUBSCRIPTION.WEBHOOK_EVENTS)("records the subscription that %s carries", async (type) => {
    await SUBSCRIPTIONS.handle({ ...SENT, data: ACTIVE_SUBSCRIPTION, type })

    expect(recorders.recordSubscription).toHaveBeenCalledExactlyOnceWith(ACTIVE_SUBSCRIPTION)
    expect(recorders.recordOrder).not.toHaveBeenCalled()
  })

  it("records nothing for an event that the handler does not list", async () => {
    await ORDERS.handle({ ...SENT, data: ACTIVE_SUBSCRIPTION, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED })
    await SUBSCRIPTIONS.handle({ ...SENT, data: PAID_ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED })

    expect(recorders.recordOrder).not.toHaveBeenCalled()
    expect(recorders.recordSubscription).not.toHaveBeenCalled()
  })
})

describe("the snapshot of Polar's prices", () => {
  it("listens to every event that creates or changes a product or a discount", () => {
    expect(PRICES?.events).toStrictEqual([
      POLAR_WEBHOOK_EVENT.DISCOUNT_CREATED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_UPDATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_CREATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
    ])
  })

  it("stores the price a product has in Polar now when Polar says the product changed", async () => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [PRODUCT] })
    await readPriceSnapshot()
    setPolarProductPrice({ amount: NEW_PRICE, productId: PRODUCT.id })

    await handlePolarEvent({
      ...SENT,
      data: polarProduct({ organizationId: "organization", product: PRODUCT }),
      type: POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
    })
    const snapshot = await readPriceSnapshot()

    expect(snapshot?.products).toContainEqual({
      amount: NEW_PRICE,
      currency: DEFAULT_CURRENCY.CODE,
      id: PRODUCT.id,
    })
  })

  it("stores the prices again when Polar says a discount was deleted", async () => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [PRODUCT] })
    await readPriceSnapshot()
    setPolarProductPrice({ amount: NEW_PRICE, productId: PRODUCT.id })
    const discount = polarDiscount({
      organizationId: "organization",
      polarDiscount: { basisPoints: 1000, id: "gone", metadata: {}, name: "Gone", products: [] },
    })

    await handlePolarEvent({ ...SENT, data: discount, type: POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED })
    const snapshot = await readPriceSnapshot()

    expect(snapshot?.products).toContainEqual({
      amount: NEW_PRICE,
      currency: DEFAULT_CURRENCY.CODE,
      id: PRODUCT.id,
    })
  })
})
