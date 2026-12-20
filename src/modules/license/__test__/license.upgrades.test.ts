import { describe, expect, it } from "vite-plus/test"

import { LICENSE_STATUS, LICENSE_TIER, LICENSE_TIERS, REVOKED_LICENSE_STATUSES } from "~/src/modules/license/license.constants"
import { hasReachedTier } from "~/src/modules/license/license.upgrades"

describe("hasReachedTier", () => {
  it("accepts an active licence of the tier that was bought or of a higher one", () => {
    const complete = { status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE }

    expect(hasReachedTier(complete, LICENSE_TIER.CORE)).toBe(true)
    expect(hasReachedTier(complete, LICENSE_TIER.COMPLETE)).toBe(true)
    expect(hasReachedTier(complete, LICENSE_TIER.AGENCY)).toBe(false)
  })

  it.each(LICENSE_TIERS)("accepts an active %s licence when the checkout names no tier", (tier) => {
    expect(hasReachedTier({ status: LICENSE_STATUS.ACTIVE, tier }, undefined)).toBe(true)
  })

  it.each(REVOKED_LICENSE_STATUSES)("refuses a %s licence of any tier", (status) => {
    for (const tier of LICENSE_TIERS) {
      expect(hasReachedTier({ status, tier }, undefined)).toBe(false)
      expect(hasReachedTier({ status, tier }, tier)).toBe(false)
    }
  })

  it("refuses an account without a licence", () => {
    expect(hasReachedTier(undefined, undefined)).toBe(false)
    expect(hasReachedTier(undefined, LICENSE_TIER.CORE)).toBe(false)
  })
})
