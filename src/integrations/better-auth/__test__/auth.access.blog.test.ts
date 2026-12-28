import { describe, expect, it } from "vite-plus/test"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

const BLOG_ACTIONS = ["read", "update", "publish"] as const

describe("blog access", () => {
  it.each(BLOG_ACTIONS)("lets admins and editors %s blog posts", (action) => {
    for (const role of [AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR]) {
      expect(hasPermission({ permission: { blog: [action] }, role }), role).toBe(true)
    }
  })

  it.each(BLOG_ACTIONS)("keeps customers from the action %s on blog posts", (action) => {
    expect(hasPermission({ permission: { blog: [action] }, role: AUTH.ROLE.CUSTOMER })).toBe(false)
  })
})
