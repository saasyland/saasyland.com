import { adminAc, defaultStatements } from "better-auth/plugins/admin/access"
import { describe, expect, it } from "vite-plus/test"

import {
  APP_STATEMENTS,
  DEFAULT_ROLE_CODE,
  ROLES,
  ROLE_CODES,
  ROLE_VALUES,
  ac,
  hasPermission,
  isRole,
} from "~/src/integrations/better-auth/auth.access"

describe("auth roles", () => {
  it("exposes a single catalog of role codes", () => {
    expect(ROLE_VALUES).toStrictEqual([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR, ROLE_CODES.CUSTOMER])
    expect(DEFAULT_ROLE_CODE).toBe(ROLE_CODES.CUSTOMER)
  })

  it("recognises only the catalogued role codes", () => {
    expect(ROLE_VALUES.filter((role) => isRole(role))).toStrictEqual(ROLE_VALUES)
    expect(isRole("unknown-role")).toBe(false)
    expect(isRole(`customer,${ROLE_CODES.ADMIN}`)).toBe(false)
    expect(isRole("")).toBe(false)
    expect(isRole(null)).toBe(false)
    expect(isRole(undefined)).toBe(false)
  })
})

describe("role permission config", () => {
  it("checks every statement Better Auth and the site declare", () => {
    expect(ac.statements).toStrictEqual({ ...defaultStatements, ...APP_STATEMENTS })
  })

  it("grants admins every statement of the site and Better Auth's user and session management", () => {
    expect(ROLES.admin.statements).toStrictEqual({ ...APP_STATEMENTS, ...adminAc.statements })
    expect(ROLES.admin.authorize({ user: ["list"] }).success).toBe(true)
    expect(ROLES.admin.authorize({ user: ["ban"] }).success).toBe(true)
    expect(ROLES.admin.authorize({ session: ["revoke"] }).success).toBe(true)
  })

  it("lets editors into the console and keeps them out of the users, their sessions, the settings and the audit log", () => {
    const editor = ROLES[ROLE_CODES.EDITOR]

    expect(editor.authorize({ admin: ["access"] }).success).toBe(true)

    for (const permission of [
      { auditLog: ["read"] },
      { session: ["list"] },
      { session: ["revoke"] },
      { settings: ["manage"] },
      { user: ["list"] },
      { user: ["get"] },
      { user: ["create"] },
      { user: ["update"] },
      { user: ["set-role"] },
      { user: ["ban"] },
      { user: ["impersonate"] },
      { user: ["set-password"] },
      { user: ["delete"] },
    ] as const) {
      expect(editor.authorize(permission).success, JSON.stringify(permission)).toBe(false)
    }
  })

  it("grants customers nothing", () => {
    expect(ROLES.customer.statements).toStrictEqual({})
    expect(ROLES.customer.authorize({ user: ["list"] }).success).toBe(false)
  })
})

describe("has permission", () => {
  it("returns true when the role grants the permission", () => {
    expect(hasPermission({ permission: { admin: ["access"] }, role: ROLE_CODES.ADMIN })).toBe(true)
    expect(hasPermission({ permission: { settings: ["manage"] }, role: ROLE_CODES.ADMIN })).toBe(true)
    expect(hasPermission({ permission: { user: ["list"] }, role: ROLE_CODES.ADMIN })).toBe(true)
  })

  it("returns false when the role does not grant the permission", () => {
    expect(hasPermission({ permission: { admin: ["access"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { settings: ["manage"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { user: ["list"] }, role: ROLE_CODES.CUSTOMER })).toBe(false)
    expect(hasPermission({ permission: { admin: ["access"] }, role: "" })).toBe(false)
    expect(hasPermission({ permission: { admin: ["access"] }, role: undefined })).toBe(false)
  })

  it("fails closed for unknown or composite role strings", () => {
    expect(hasPermission({ permission: { admin: ["access"] }, role: "unknown-role" })).toBe(false)
    expect(hasPermission({ permission: { admin: ["access"] }, role: `customer,${ROLE_CODES.ADMIN}` })).toBe(false)
  })
})

describe("staff", () => {
  it.each([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])("counts a %s as staff, who opens the admin console", (role) => {
    expect(hasPermission({ permission: { admin: ["access"] }, role })).toBe(true)
  })

  it.each([ROLE_CODES.CUSTOMER, "", "unknown-role", `${ROLE_CODES.CUSTOMER},${ROLE_CODES.ADMIN}`, null, undefined])(
    "does not count %j as staff",
    (role) => {
      expect(hasPermission({ permission: { admin: ["access"] }, role })).toBe(false)
    },
  )
})
