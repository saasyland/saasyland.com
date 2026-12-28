import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("page access", () => {
  it("lets admins and editors update the pages of the site", () => {
    for (const role of [AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR]) {
      expect(hasPermission({ permission: { page: ["update"] }, role }), role).toBe(true)
    }
  })

  it("keeps customers from updating the pages of the site", () => {
    expect(hasPermission({ permission: { page: ["update"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
