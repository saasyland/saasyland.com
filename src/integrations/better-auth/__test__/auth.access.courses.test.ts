import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("courses access", () => {
  it("lets admins manage courses and videos", () => {
    expect(hasPermission({ permission: { course: ["create", "delete"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
    expect(hasPermission({ permission: { video: ["read", "delete"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
  })

  it("lets editors manage courses and videos", () => {
    expect(hasPermission({ permission: { course: ["create", "read", "update", "delete"] }, role: AUTH.ROLE.EDITOR })).toBe(true)
    expect(hasPermission({ permission: { video: ["read", "delete"] }, role: AUTH.ROLE.EDITOR })).toBe(true)
  })

  it("keeps customers out of course and video management", () => {
    expect(hasPermission({ permission: { course: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { video: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
