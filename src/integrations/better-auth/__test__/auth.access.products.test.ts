import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("products access", () => {
  it("lets admins manage products and categories", () => {
    expect(hasPermission({ permission: { category: ["create", "delete"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
    expect(hasPermission({ permission: { product: ["create", "delete"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
  })

  it("lets editors manage categories and keeps them out of products", () => {
    expect(hasPermission({ permission: { category: ["create", "read", "update", "delete"] }, role: AUTH.ROLE.EDITOR })).toBe(true)

    for (const action of ["create", "read", "update", "delete"] as const) {
      expect(hasPermission({ permission: { product: [action] }, role: AUTH.ROLE.EDITOR }), action).toBe(false)
    }
  })

  it("keeps customers out of products and categories", () => {
    expect(hasPermission({ permission: { category: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { product: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
