import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"

describe("blog access", () => {
  it("lets admins and editors read the list of blog posts", () => {
    for (const role of [ROLE_CODES.ADMIN, ROLE_CODES.EDITOR]) {
      expect(hasPermission({ permission: { blog: ["read"] }, role }), role).toBe(true)
    }
  })

  it("keeps customers out of the list of blog posts", () => {
    expect(hasPermission({ permission: { blog: ["read"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
  })
})
