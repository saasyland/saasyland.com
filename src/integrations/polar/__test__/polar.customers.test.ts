import { describe, expect, it, vi } from "vite-plus/test"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { updatePolarCustomerEmail } from "~/src/integrations/polar/polar.customers"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"

import { polarCustomer } from "~/src/lib/testing/lib/polar"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"

const ACCOUNT = { email: "moved@example.test", id: "01900000-0000-7000-8000-0000000000c1" }

describe(updatePolarCustomerEmail, () => {
  it("logs and swallows a failure to reach Polar", async () => {
    const outage = new TypeError("fetch failed")
    vi.spyOn(polar.customers, "updateExternal").mockRejectedValue(outage)
    const failure = vi.spyOn(console, "error").mockReturnValue()

    await updatePolarCustomerEmail(ACCOUNT)
    await flushWaitUntil()

    expect(failure).toHaveBeenCalledWith({ event: LOG_EVENT.POLAR.CUSTOMER_EMAIL, userId: ACCOUNT.id }, outage)
  })

  it("sends the address to the customer whose external ID is the account", async () => {
    const update = vi
      .spyOn(polar.customers, "updateExternal")
      .mockResolvedValue(polarCustomer({ externalId: ACCOUNT.id, organizationId: "organization-sample" }))

    await updatePolarCustomerEmail(ACCOUNT)
    await flushWaitUntil()

    expect(update).toHaveBeenCalledWith(ACCOUNT.id, { email: ACCOUNT.email }, { timeout: POLAR.REQUEST_TIMEOUT_SECONDS })
  })
})
