import { describe, expect, it } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE } from "~/src/modules/license/license.constants"
import { hasIssuedKey, hasReachedTier, licenseSummaryStatus, maskLicenseKey, quickStartStep } from "~/src/modules/license/license.utils"

describe(hasReachedTier, () => {
  it("accepts an active licence of the tier that was bought or of a higher one", () => {
    const complete = { status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE }

    expect(hasReachedTier(complete, LICENSE.TIER.CORE)).toBe(true)
    expect(hasReachedTier(complete, LICENSE.TIER.COMPLETE)).toBe(true)
    expect(hasReachedTier(complete, LICENSE.TIER.AGENCY)).toBe(false)
  })

  it.each(LICENSE.TIERS)("accepts an active %s licence when the checkout names no tier", (tier) => {
    expect(hasReachedTier({ status: LICENSE.STATUS.ACTIVE, tier }, undefined)).toBe(true)
  })

  it.each(LICENSE.REVOKED_STATUSES)("refuses a %s licence of any tier", (status) => {
    for (const tier of LICENSE.TIERS) {
      expect(hasReachedTier({ status, tier }, undefined)).toBe(false)
      expect(hasReachedTier({ status, tier }, tier)).toBe(false)
    }
  })

  it("refuses an account without a licence", () => {
    expect(hasReachedTier(undefined, undefined)).toBe(false)
    expect(hasReachedTier(undefined, LICENSE.TIER.CORE)).toBe(false)
  })
})

describe(hasIssuedKey, () => {
  it("holds for an active licence with a Polar key and for nothing else", () => {
    expect(hasIssuedKey(licenseRow())).toBe(true)
    expect(hasIssuedKey(licenseRow({ polarLicenseKeyId: null }))).toBe(false)
    expect(hasIssuedKey(licenseRow({ status: LICENSE.STATUS.REVOKED }))).toBe(false)
    expect(hasIssuedKey()).toBe(false)
  })
})

describe(licenseSummaryStatus, () => {
  it("gives an active licence without a key the pending status and every other licence its own", () => {
    expect(licenseSummaryStatus(licenseRow())).toBe(LICENSE.STATUS.ACTIVE)
    expect(licenseSummaryStatus(licenseRow({ polarLicenseKeyId: null }))).toBe(LICENSE.KEY.PENDING)
    expect(licenseSummaryStatus(licenseRow({ status: LICENSE.STATUS.REFUNDED }))).toBe(LICENSE.STATUS.REFUNDED)
  })
})

const [ACTIVATE_LINE, INIT_LINE] = CLI.SETUP_LINES
const AT = new Date("2026-11-20T09:00:00.000Z")

describe("the next step of a buyer", () => {
  it("names the next command: activate first, then init, then init again for another project", () => {
    expect(quickStartStep({ activatedAt: null, deliveredAt: null })).toStrictEqual({
      line: ACTIVATE_LINE,
      step: CLI.QUICK_START_STEP.ACTIVATE,
    })
    expect(quickStartStep({ activatedAt: AT, deliveredAt: null })).toStrictEqual({ line: INIT_LINE, step: CLI.QUICK_START_STEP.INIT })
    expect(quickStartStep({ activatedAt: AT, deliveredAt: AT })).toStrictEqual({ line: INIT_LINE, step: CLI.QUICK_START_STEP.ANOTHER })
  })

  it("hides every character but the dashes and the last four", () => {
    expect(maskLicenseKey("ABCD-EFGH-IJKL")).toBe("••••-••••-IJKL")
    expect(maskLicenseKey("ABC")).toBe("ABC")
  })
})
