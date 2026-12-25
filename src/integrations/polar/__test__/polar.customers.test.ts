import { describe, expect, it, vi } from "vite-plus/test"

import { polarCustomer } from "~/src/platform/testing/lib/polar"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_REQUEST_TIMEOUT_SECONDS } from "~/src/integrations/polar/polar.constants"
import { updatePolarCustomerEmail } from "~/src/integrations/polar/polar.customers"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

const ACCOUNT = { email: "moved@example.test", id: "01900000-0000-7000-8000-0000000000c1" }

describe("updatePolarCustomerEmail", () => {
  it("logs and swallows a failure to reach Polar", async () => {
    const outage = new TypeError("fetch failed")
    vi.spyOn(polar.customers, "updateExternal").mockRejectedValue(outage)
    const failure = vi.spyOn(console, "error").mockReturnValue()

    await expect(updatePolarCustomerEmail(ACCOUNT)).resolves.toBeUndefined()

    expect(failure).toHaveBeenCalledWith({ event: LOG_EVENT.POLAR.CUSTOMER_EMAIL, userId: ACCOUNT.id }, outage)
  })

  it("sends the address to the customer whose external ID is the account", async () => {
    const update = vi
      .spyOn(polar.customers, "updateExternal")
      .mockResolvedValue(polarCustomer({ externalId: ACCOUNT.id, organizationId: "organization-sample" }))

    await updatePolarCustomerEmail(ACCOUNT)

    expect(update).toHaveBeenCalledWith(ACCOUNT.id, { email: ACCOUNT.email }, { timeout: POLAR_REQUEST_TIMEOUT_SECONDS })
  })
})
