import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { refundPolarOrder } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_WEBHOOK_DELIVERY } from "~/src/integrations/polar/polar.constants"
import { RESEND_ERROR, RESEND_IDEMPOTENCY_KEY_HOURS } from "~/src/integrations/resend/resend.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"
import { buyLicense, deliver, emailSubjects, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import { LICENSE_EMAIL_PURPOSE, LICENSE_TIER, LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"

import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_MINUTE } from "~/src/lib/duration"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("events Polar delivers again", () => {
  it("retries a failed delivery for the last time while Resend still holds the email's idempotency key", () => {
    const lastRetry = (POLAR_WEBHOOK_DELIVERY.ATTEMPTS - 1) * POLAR_WEBHOOK_DELIVERY.MAX_RETRY_INTERVAL_MINUTES * MILLISECONDS_PER_MINUTE

    expect(lastRetry).toBeLessThan(RESEND_IDEMPOTENCY_KEY_HOURS * MILLISECONDS_PER_HOUR)
  })

  it("acknowledges an order.paid delivered again after an upgrade, and confirms each order once", async () => {
    const { buyer, order } = await buyLicense(LICENSE_TIER.CORE)
    const upgrade = await upgradeTo(buyer, LICENSE_TIER.COMPLETE)
    await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, upgrade.order)

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, order)).toBe(HTTP_STATUS.OK)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION)).toStrictEqual([
      "Your SaaSy Land Core licence",
      "Your SaaSy Land Complete licence",
    ])
  })

  it("acknowledges an order.refunded delivered again after the support address changed, and sends one refund notice", async () => {
    vi.spyOn(console, "warn").mockReturnValue()
    const { buyer, order } = await buyLicense(LICENSE_TIER.CORE)
    const refunded = refundPolarOrder(order.id, order.net_amount)
    await deliver(LICENSE_WEBHOOK_EVENTS.onOrderRefunded, refunded)
    await db.update(businessProfile).set({ supportEmail: "support@example.test" })

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderRefunded, refunded)).toBe(HTTP_STATUS.OK)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(RESEND_ERROR.KEY_USED_WITH_OTHER_PAYLOAD)])
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.REFUND_NOTICE)).toStrictEqual([
      "Your SaaSy Land Core licence was refunded",
    ])
  })
})
