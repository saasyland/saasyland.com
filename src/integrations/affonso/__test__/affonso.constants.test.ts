import { describe, expect, it } from "vite-plus/test"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

describe("the affiliate terms", () => {
  it("holds each commission for longer than the refund period, so a refunded order never pays a commission", () => {
    expect(AFFONSO.TERMS.HOLD_DAYS).toBeGreaterThan(REFUND_TERMS.WITHDRAWAL_DAYS)
  })
})
