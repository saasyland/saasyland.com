import { describe, expect, it } from "vite-plus/test"

import { ROLE_CODES, hasPermission } from "~/src/integrations/better-auth/auth.access"

describe("courses access", () => {
  it("lets admins manage courses and videos", () => {
    expect(hasPermission({ permission: { course: ["create", "delete"] }, role: ROLE_CODES.ADMIN })).toBe(true)
    expect(hasPermission({ permission: { video: ["read", "delete"] }, role: ROLE_CODES.ADMIN })).toBe(true)
  })

  it("lets editors manage courses and videos", () => {
    expect(hasPermission({ permission: { course: ["create", "read", "update", "delete"] }, role: ROLE_CODES.EDITOR })).toBe(true)
    expect(hasPermission({ permission: { video: ["read", "delete"] }, role: ROLE_CODES.EDITOR })).toBe(true)
  })

  it("keeps customers out of course and video management", () => {
    expect(hasPermission({ permission: { course: ["read"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { video: ["read"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
  })
})
