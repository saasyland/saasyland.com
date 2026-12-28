import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { upgradePrice } from "~/src/modules/license/license.checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/license/license.checkout"), { spy: true })

vi.mock(import("~/src/modules/license/use-cases/get-license"), { spy: true })

const session = createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER })
const coreLicense = licenseRow({ userId: session.user.id })

describe(upgradePriceQuery, () => {
  it("says the price could not be worked out, instead of failing the licence page, when reading what the buyer paid fails", async () => {
    signInAs(session.user)
    vi.mocked(getLicense).mockReset().mockResolvedValue(coreLicense)
    const failure = new Error("Polar did not answer")
    vi.mocked(upgradePrice).mockReset().mockRejectedValue(failure)
    const consoleError = vi.spyOn(console, "error").mockReturnValue()

    await expect(executeQuery(upgradePriceQuery({ tier: LICENSE.TIER.COMPLETE }))).resolves.toStrictEqual({
      outcome: READ_OUTCOME.UNAVAILABLE,
    })
    expect(consoleError).toHaveBeenCalledWith({ event: LOG_EVENT.LICENSE.UPGRADE_PRICE, tier: LICENSE.TIER.COMPLETE }, failure)
  })
})
