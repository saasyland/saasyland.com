import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"

describe("newsletter access", () => {
  it("lets admins and editors read the subscribers and write and send issues", () => {
    for (const role of [ROLE_CODES.ADMIN, ROLE_CODES.EDITOR]) {
      expect(hasPermission({ permission: { newsletter: ["read", "create", "send"] }, role }), role).toBe(true)
    }
  })

  it("keeps customers out of the newsletter", () => {
    expect(hasPermission({ permission: { newsletter: ["read"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
  })
})
