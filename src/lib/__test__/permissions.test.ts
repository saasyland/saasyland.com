import { describe, expect, it } from "vite-plus/test"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"

import { permitted } from "~/src/lib/permissions"

const USERS = { id: "users", permission: { user: ["list"] } } as const
const CONSOLE = { id: "console", permission: { admin: ["access"] } } as const

describe("permitted", () => {
  it.each([
    { expected: [USERS, CONSOLE], role: ROLE_CODES.ADMIN },
    { expected: [CONSOLE], role: ROLE_CODES.EDITOR },
    { expected: [], role: ROLE_CODES.CUSTOMER },
    { expected: [], role: undefined },
  ])("returns the items the role $role holds the permission of", ({ expected, role }) => {
    expect(permitted({ items: [USERS, CONSOLE], role })).toStrictEqual(expected)
  })
})
