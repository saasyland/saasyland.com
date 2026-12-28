import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("orders access", () => {
  it("lets admins read and refund orders", () => {
    expect(hasPermission({ permission: { order: ["read", "refund"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
  })

  it("keeps editors out of orders and refunds", () => {
    expect(hasPermission({ permission: { order: ["read"] }, role: AUTH.ROLE.EDITOR })).toBe(false)
    expect(hasPermission({ permission: { order: ["refund"] }, role: AUTH.ROLE.EDITOR })).toBe(false)
  })

  it("keeps customers out of orders", () => {
    expect(hasPermission({ permission: { order: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
