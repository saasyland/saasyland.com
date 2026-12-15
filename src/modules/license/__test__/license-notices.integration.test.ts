import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { refundPolarOrder } from "~/src/platform/testing/mocks/polar"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { buyLicense, deliver, emailSubjects, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import { LICENSE_EMAIL_PURPOSE, LICENSE_TIER, LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"

import { MILLISECONDS_PER_DAY } from "~/src/lib/duration"

const NOW = new Date("2026-12-15T10:00:00.000Z")
const NEXT_DAY = new Date(NOW.getTime() + MILLISECONDS_PER_DAY + 1)

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("one email per order and purpose", () => {
  it("sends one purchase confirmation however late Polar delivers order.paid again", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
    const { buyer, order } = await buyLicense(LICENSE_TIER.CORE)

    vi.setSystemTime(NEXT_DAY)

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, order)).toBe(HTTP_STATUS.OK)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION)).toStrictEqual(["Your SaaSy Land Core licence"])
  })

  it("acknowledges an order.paid that Polar delivers again after an upgrade, without another confirmation", async () => {
    const { buyer, order } = await buyLicense(LICENSE_TIER.CORE)
    const upgrade = await upgradeTo(buyer, LICENSE_TIER.COMPLETE)
    await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, upgrade.order)

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, order)).toBe(HTTP_STATUS.OK)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION)).toStrictEqual([
      "Your SaaSy Land Core licence",
      "Your SaaSy Land Complete licence",
    ])
  })

  it("sends one refund notice however late Polar delivers order.refunded again", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
    const { buyer, order } = await buyLicense(LICENSE_TIER.CORE)
    const refunded = refundPolarOrder(order.id, order.net_amount)
    await deliver(LICENSE_WEBHOOK_EVENTS.onOrderRefunded, refunded)

    vi.setSystemTime(NEXT_DAY)

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderRefunded, refunded)).toBe(HTTP_STATUS.OK)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.REFUND_NOTICE)).toStrictEqual([
      "Your SaaSy Land Core licence was refunded",
    ])
  })
})
