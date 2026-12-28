import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("newsletter access", () => {
  it("lets admins and editors read the subscribers and write and send issues", () => {
    for (const role of [AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR]) {
      expect(hasPermission({ permission: { newsletter: ["read", "create", "send"] }, role }), role).toBe(true)
    }
  })

  it("keeps customers out of the newsletter", () => {
    expect(hasPermission({ permission: { newsletter: ["read"] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
