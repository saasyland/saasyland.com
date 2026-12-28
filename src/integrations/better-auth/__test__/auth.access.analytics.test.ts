import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

describe("analytics access", () => {
  it("lets admins read the traffic and the licence counts", () => {
    expect(hasPermission({ permission: { analytics: ["read"] }, role: AUTH.ROLE.ADMIN })).toBe(true)
  })

  it.each([AUTH.ROLE.EDITOR, AUTH.ROLE.CUSTOMER])("keeps the %s role out of them", (role) => {
    expect(hasPermission({ permission: { analytics: ["read"] }, role })).toBe(false)
  })
})
