import { describe, expect, it } from "vite-plus/test"

import { ROLE_CODES, hasPermission } from "~/src/integrations/better-auth/auth.access"

describe("page access", () => {
  it("lets admins and editors update the pages of the site", () => {
    for (const role of [ROLE_CODES.ADMIN, ROLE_CODES.EDITOR]) {
      expect(hasPermission({ permission: { page: ["update"] }, role }), role).toBe(true)
    }
  })

  it("keeps customers from updating the pages of the site", () => {
    expect(hasPermission({ permission: { page: ["update"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
  })
})
