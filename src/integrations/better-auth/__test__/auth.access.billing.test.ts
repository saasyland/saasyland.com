import { describe, expect, it } from "vite-plus/test"

import { ROLE_CODES, hasPermission } from "~/src/integrations/better-auth/auth.access"

describe("orders access", () => {
  it("lets admins read and refund orders", () => {
    expect(hasPermission({ permission: { order: ["read", "refund"] }, role: ROLE_CODES.ADMIN })).toBe(true)
  })

  it("keeps editors out of orders and refunds", () => {
    expect(hasPermission({ permission: { order: ["read"] }, role: ROLE_CODES.EDITOR })).toBe(false)
    expect(hasPermission({ permission: { order: ["refund"] }, role: ROLE_CODES.EDITOR })).toBe(false)
  })

  it("keeps customers out of orders", () => {
    expect(hasPermission({ permission: { order: ["read"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
  })
})
