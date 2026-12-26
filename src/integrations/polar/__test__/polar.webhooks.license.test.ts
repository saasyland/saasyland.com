import type { webhooks } from "@polar-sh/sdk/2026-10"
import { execFileSync } from "node:child_process"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR_DISPUTE_STATUS, POLAR_ORDER_STATUS, POLAR_RECURRING_INTERVAL } from "~/src/integrations/polar/polar.constants"
import { POLAR_EVENTS } from "~/src/integrations/polar/polar.verify"
import { POLAR_EVENT_HANDLERS, handlePolarEvent } from "~/src/integrations/polar/polar.webhooks"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIER, LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import type { licenseWebhookHandlers } from "~/src/modules/license/license.webhooks"
import type { recordOrder } from "~/src/modules/order/use-cases/record-order"
import type { recordSubscription } from "~/src/modules/subscription/use-cases/record-subscription"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { type Result, attemptAsync } from "~/src/lib/errors/result"
import { packageManagerExecutable } from "~/src/lib/programs/executables"
import { POLAR_API_VERSION, type PolarProduct, polarCustomer, polarOrder } from "~/src/lib/testing/lib/polar"
import { createPolarDispute, createPolarOrder, grantPolarLicenseKey } from "~/src/lib/testing/mocks/polar"

const recorders = vi.hoisted(() => ({
  recordOrder: vi.fn<typeof recordOrder>(),
  recordSubscription: vi.fn<typeof recordSubscription>(),
}))

const handlers = vi.hoisted(() => ({
  onBenefitGrantCreated: vi.fn<(typeof licenseWebhookHandlers)["onBenefitGrantCreated"]>(),
  onBenefitGrantRevoked: vi.fn<(typeof licenseWebhookHandlers)["onBenefitGrantRevoked"]>(),
  onDisputeCreated: vi.fn<(typeof licenseWebhookHandlers)["onDisputeCreated"]>(),
  onDisputeUpdated: vi.fn<(typeof licenseWebhookHandlers)["onDisputeUpdated"]>(),
  onOrderPaid: vi.fn<(typeof licenseWebhookHandlers)["onOrderPaid"]>(),
  onOrderRefunded: vi.fn<(typeof licenseWebhookHandlers)["onOrderRefunded"]>(),
}))

vi.mock(import("~/src/modules/order/use-cases/record-order"), () => ({ recordOrder: recorders.recordOrder }))
vi.mock(import("~/src/modules/subscription/use-cases/record-subscription"), () => ({ recordSubscription: recorders.recordSubscription }))
vi.mock(import("~/src/modules/license/license.webhooks"), () => ({ licenseWebhookHandlers: handlers }))

const PRODUCT = {
  id: "product-billing",
  name: "Billing",
  price: { amount: 1500, currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: POLAR_RECURRING_INTERVAL.YEAR,
} as const satisfies PolarProduct

const ORDER = polarOrder({
  checkoutId: null,
  customer: polarCustomer({ externalId: "billing-customer", organizationId: "organization-billing" }),
  metadata: {},
  product: PRODUCT,
  status: POLAR_ORDER_STATUS.PAID,
})

const SENT = { api_version: POLAR_API_VERSION, timestamp: "2026-11-16T12:00:00.000Z" }

const PAID: webhooks.WebhookPayload = { ...SENT, data: ORDER, type: POLAR_WEBHOOK_EVENT.ORDER_PAID }

const [ORDERS, , LICENSE_EVENTS] = POLAR_EVENT_HANDLERS

const deliveries = () => {
  const order = createPolarOrder({ externalCustomerId: "license-buyer", productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] })
  const grant = grantPolarLicenseKey({ order })
  const dispute = createPolarDispute({ orderId: order.id, status: POLAR_DISPUTE_STATUS.LOST })

  return [
    { event: { ...SENT, data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated }, handler: handlers.onBenefitGrantCreated },
    { event: { ...SENT, data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked }, handler: handlers.onBenefitGrantRevoked },
    { event: { ...SENT, data: dispute, type: LICENSE_WEBHOOK_EVENTS.onDisputeCreated }, handler: handlers.onDisputeCreated },
    { event: { ...SENT, data: dispute, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated }, handler: handlers.onDisputeUpdated },
    { event: { ...SENT, data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid }, handler: handlers.onOrderPaid },
    { event: { ...SENT, data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded }, handler: handlers.onOrderRefunded },
  ] as const
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("the licence's Polar events", () => {
  it("subscribes Polar to the licence's events, to those of the order and subscription copies and to those that change a price", () => {
    expect(POLAR_EVENTS).toStrictEqual([
      LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated,
      LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked,
      POLAR_WEBHOOK_EVENT.DISCOUNT_CREATED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_DELETED,
      POLAR_WEBHOOK_EVENT.DISCOUNT_UPDATED,
      LICENSE_WEBHOOK_EVENTS.onDisputeCreated,
      LICENSE_WEBHOOK_EVENTS.onDisputeUpdated,
      POLAR_WEBHOOK_EVENT.ORDER_CREATED,
      POLAR_WEBHOOK_EVENT.ORDER_PAID,
      POLAR_WEBHOOK_EVENT.ORDER_REFUNDED,
      POLAR_WEBHOOK_EVENT.ORDER_UPDATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_CREATED,
      POLAR_WEBHOOK_EVENT.PRODUCT_UPDATED,
      POLAR_WEBHOOK_EVENT.SUBSCRIPTION_CREATED,
      POLAR_WEBHOOK_EVENT.SUBSCRIPTION_UPDATED,
    ])
  })

  it("subscribes to every event a handler lists, each once and in order", () => {
    expect(POLAR_EVENTS).toStrictEqual(POLAR_EVENTS.toSorted(codeUnitOrder))
    expect(new Set(POLAR_EVENTS).size).toBe(POLAR_EVENTS.length)
    expect(new Set(POLAR_EVENTS)).toStrictEqual(new Set(POLAR_EVENT_HANDLERS.flatMap(({ events }) => events)))
  })

  it("loads in Bun outside the Worker, where polar:verify reads the events", () => {
    const script = `const { POLAR_EVENTS } = await import("~/src/integrations/polar/polar.verify"); process.stdout.write(JSON.stringify(POLAR_EVENTS))`

    const printed = execFileSync(packageManagerExecutable(), ["--eval", script], { encoding: "utf8" })

    expect(JSON.parse(printed)).toStrictEqual(POLAR_EVENTS)
  })

  it("listens to exactly the events the licence webhook handlers handle", () => {
    expect(LICENSE_EVENTS.events).toStrictEqual(Object.values(LICENSE_WEBHOOK_EVENTS))
    expect(deliveries().map(({ event }) => event.type)).toStrictEqual(LICENSE_EVENTS.events)
  })

  it("hands each event to its own handler and to no other", async () => {
    for (const { event, handler } of deliveries()) {
      vi.clearAllMocks()

      await LICENSE_EVENTS.handle(event)

      expect(handler).toHaveBeenCalledExactlyOnceWith(event)
      expect(Object.values(handlers).filter(({ mock }) => mock.calls.length > 0)).toStrictEqual([handler])
    }
  })

  it("hands a payment to the licence and to the copy of the order, and to no subscription", async () => {
    expect(ORDERS.events).toStrictEqual(
      expect.arrayContaining([LICENSE_WEBHOOK_EVENTS.onOrderPaid, LICENSE_WEBHOOK_EVENTS.onOrderRefunded]),
    )

    await handlePolarEvent(PAID)

    expect(recorders.recordOrder).toHaveBeenCalledExactlyOnceWith(ORDER)
    expect(handlers.onOrderPaid).toHaveBeenCalledExactlyOnceWith(PAID)
    expect(recorders.recordSubscription).not.toHaveBeenCalled()
  })

  it("runs the licence and the copy in parallel and waits for both", async () => {
    const slow = Promise.withResolvers<undefined>()
    recorders.recordOrder.mockReturnValueOnce(slow.promise)

    const settled = vi.fn<() => void>()
    const dispatch = handlePolarEvent(PAID).then(settled)
    await vi.waitFor(() => {
      expect(handlers.onOrderPaid).toHaveBeenCalledExactlyOnceWith(PAID)
    })

    expect(settled).not.toHaveBeenCalled()

    slow.resolve(undefined)
    await dispatch

    expect(settled).toHaveBeenCalledOnce()
  })

  it("waits for both before it rejects with every failure, so the plugin answers 500 and Polar retries", async () => {
    const mirror = new Error("mirror unavailable")
    const licence = new Error("licence store unavailable")
    const slow = Promise.withResolvers<undefined>()
    recorders.recordOrder.mockRejectedValueOnce(mirror)
    handlers.onOrderPaid.mockReturnValueOnce(slow.promise)

    const settled = vi.fn<(dispatched: Result<unknown>) => void>()
    const dispatch = attemptAsync(() => handlePolarEvent(PAID)).then(settled)
    await vi.waitFor(() => {
      expect(handlers.onOrderPaid).toHaveBeenCalledExactlyOnceWith(PAID)
    })

    expect(settled).not.toHaveBeenCalled()

    slow.reject(licence)
    await dispatch

    expect(settled).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        error: new AggregateError([mirror, licence], `2 of 2 handlers failed on ${POLAR_WEBHOOK_EVENT.ORDER_PAID}`),
        ok: false,
      }),
    )
  })
})
