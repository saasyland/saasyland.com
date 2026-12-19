import { describe, expect, it } from "vite-plus/test"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { isReferral } from "~/src/lib/affiliate-referral"

const PARTNER = "jane"

const CAMPAIGN_PARAM = "utm_source"

describe("isReferral", () => {
  it.each(AFFONSO.REFERRAL_PARAMS)("counts a visit with ?%s= as a referral", (param) => {
    expect(isReferral({ search: { [param]: PARTNER } })).toBe(true)
  })

  it("does not count a visit without a referral parameter", () => {
    expect(isReferral({ search: {} })).toBe(false)
    expect(isReferral({ search: { [CAMPAIGN_PARAM]: PARTNER } })).toBe(false)
  })
})
