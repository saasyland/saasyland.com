import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"

describe("analytics access", () => {
  it("lets admins read the traffic and the licence counts", () => {
    expect(hasPermission({ permission: { analytics: ["read"] }, role: ROLE_CODES.ADMIN })).toBe(true)
  })

  it.each([ROLE_CODES.EDITOR, ROLE_CODES.CUSTOMER])("keeps the %s role out of them", (role) => {
    expect(hasPermission({ permission: { analytics: ["read"] }, role })).toBe(false)
  })
})
