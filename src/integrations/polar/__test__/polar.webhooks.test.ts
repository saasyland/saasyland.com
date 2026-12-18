import { execFileSync } from "node:child_process"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { packageManagerExecutable } from "~/src/platform/executables"
import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import {
  POLAR_API_VERSION,
  type PolarProduct,
  polarCustomer,
  polarDiscount,
  polarOrder,
  polarProduct,
  polarSubscription,
} from "~/src/platform/testing/lib/polar"
import { seedPolarCatalogue, setPolarProductPrice } from "~/src/platform/testing/mocks/polar"

import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS, POLAR_RECURRING_INTERVAL, POLAR_SUBSCRIPTION_STATUS } from "~/src/integrations/polar/polar.constants"
import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import { POLAR_EVENTS, POLAR_EVENT_HANDLERS, type PolarEventHandler, handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { ORDER_WEBHOOK_EVENTS } from "~/src/modules/order/order.constants"
import type { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { SUBSCRIPTION_WEBHOOK_EVENTS } from "~/src/modules/subscription/subscription.constants"
import type { recordSubscription } from "~/src/modules/subscription/use-cases/record-subscription"

import { codeUnitOrder } from "~/src/lib/sort-order"

const recorders = vi.hoisted(() => ({
  recordOrder: vi.fn<typeof recordOrder>(),
  recordSubscription: vi.fn<typeof recordSubscription>(),
}))

vi.mock(import("~/src/modules/order/use-cases/record-order"), () => ({ recordOrder: recorders.recordOrder }))
vi.mock(import("~/src/modules/subscription/use-cases/record-subscription"), () => ({ recordSubscription: recorders.recordSubscription }))

const PRODUCT = {
  id: "product-billing",
  name: "Billing",
  price: { amount: 1500, currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: POLAR_RECURRING_INTERVAL.YEAR,
} as const satisfies PolarProduct

const CUSTOMER = polarCustomer({ externalId: "billing-customer", organizationId: "organization-billing" })

const ORDER = polarOrder({
  checkoutId: JSON_NULL,
  customer: CUSTOMER,
  metadata: {},
  product: PRODUCT,
  status: POLAR_ORDER_STATUS.PAID,
})

const SUBSCRIPTION = polarSubscription({ customer: CUSTOMER, product: PRODUCT, status: POLAR_SUBSCRIPTION_STATUS.ACTIVE })

const SENT = { api_version: POLAR_API_VERSION, timestamp: "2026-11-16T12:00:00.000Z" }

const [ORDERS, SUBSCRIPTIONS] = POLAR_EVENT_HANDLERS

const PRICES = POLAR_EVENT_HANDLERS.find(({ events }: PolarEventHandler) => events.includes(POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED))

const NEW_PRICE = 1900

beforeEach(() => {
  vi.clearAllMocks()
})

describe("Polar event dispatch", () => {
  it("subscribes to every event a handler lists, each once and in order", () => {
    expect(POLAR_EVENTS).toStrictEqual(POLAR_EVENTS.toSorted(codeUnitOrder))
    expect(POLAR_EVENTS.filter((event, index) => index > 0 && (POLAR_EVENTS[index - 1] ?? "") >= event)).toStrictEqual([])
    expect(new Set(POLAR_EVENTS).size).toBe(POLAR_EVENTS.length)
    expect(new Set(POLAR_EVENTS)).toStrictEqual(new Set(POLAR_EVENT_HANDLERS.flatMap(({ events }) => events)))
  })

  it("hands an event only to the handlers that list it", async () => {
    await handlePolarEvent({ ...SENT, data: SUBSCRIPTION, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED })

    expect(recorders.recordSubscription).toHaveBeenCalledExactlyOnceWith(SUBSCRIPTION)
    expect(recorders.recordOrder).not.toHaveBeenCalled()

    await handlePolarEvent({ ...SENT, data: ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_CREATED })

    expect(recorders.recordOrder).toHaveBeenCalledExactlyOnceWith(ORDER)
    expect(recorders.recordSubscription).toHaveBeenCalledOnce()
  })

  it("rejects with every failure, so the plugin answers 500 and Polar retries", async () => {
    const mirror = new Error("mirror unavailable")
    recorders.recordOrder.mockRejectedValueOnce(mirror)

    const rejected = vi.fn<(error: unknown) => void>()
    await handlePolarEvent({ ...SENT, data: ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED }).catch(rejected)

    expect(rejected).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ errors: [mirror], message: `1 of 1 handlers failed on ${POLAR_WEBHOOK_EVENT.ORDER_UPDATED}` }),
    )
    expect(rejected.mock.calls[0]?.[0]).toBeInstanceOf(AggregateError)
  })

  it("loads in Bun outside the Worker, where polar:verify reads the events", () => {
    const script = `const { POLAR_EVENTS } = await import("~/src/integrations/polar/polar.webhooks"); process.stdout.write(JSON.stringify(POLAR_EVENTS))`

    const printed = execFileSync(packageManagerExecutable(), ["--eval", script], { encoding: "utf8" })

    expect(JSON.parse(printed)).toStrictEqual(POLAR_EVENTS)
  })
})

describe("the copies of Polar's orders and subscriptions", () => {
  it("listens to the events that create or change an order or a subscription, and to the payment and the refund that the licence takes too", () => {
    expect(ORDERS.events).toStrictEqual(ORDER_WEBHOOK_EVENTS)
    expect(ORDER_WEBHOOK_EVENTS).toStrictEqual([
      POLAR_WEBHOOK_EVENT.ORDER_CREATED,
      POLAR_WEBHOOK_EVENT.ORDER_PAID,
      POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
      POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
    ])
    expect(SUBSCRIPTIONS.events).toStrictEqual(SUBSCRIPTION_WEBHOOK_EVENTS)
    expect(SUBSCRIPTION_WEBHOOK_EVENTS).toStrictEqual([POLAR_WEBHOOK_EVENT.SUBSCRIPTION_CREATED, POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED])
  })

  it.each(ORDER_WEBHOOK_EVENTS)("records the order that %s carries", async (type) => {
    await ORDERS.handle({ ...SENT, data: ORDER, type })

    expect(recorders.recordOrder).toHaveBeenCalledExactlyOnceWith(ORDER)
    expect(recorders.recordSubscription).not.toHaveBeenCalled()
  })

  it.each(SUBSCRIPTION_WEBHOOK_EVENTS)("records the subscription that %s carries", async (type) => {
    await SUBSCRIPTIONS.handle({ ...SENT, data: SUBSCRIPTION, type })

    expect(recorders.recordSubscription).toHaveBeenCalledExactlyOnceWith(SUBSCRIPTION)
    expect(recorders.recordOrder).not.toHaveBeenCalled()
  })

  it("records nothing for an event that the handler does not list", async () => {
    await ORDERS.handle({ ...SENT, data: SUBSCRIPTION, type: POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED })
    await SUBSCRIPTIONS.handle({ ...SENT, data: ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED })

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
      currency: DEFAULT_CURRENCY_CODE,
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
      currency: DEFAULT_CURRENCY_CODE,
      id: PRODUCT.id,
    })
  })
})
