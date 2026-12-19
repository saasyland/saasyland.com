import { defaultStatements } from "better-auth/plugins/admin/access"
import { describe, expect, it } from "vite-plus/test"

import { ROLES, ac } from "~/src/integrations/better-auth/auth.access"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"

describe("the website's access control", () => {
  it("keeps the statements of the website", () => {
    expect(ac.statements).toMatchInlineSnapshot(`
      {
        "admin": [
          "access",
        ],
        "analytics": [
          "read",
        ],
        "auditLog": [
          "read",
        ],
        "blog": [
          "read",
          "update",
          "publish",
        ],
        "category": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "course": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "license": [
          "assign",
          "resend",
          "revoke",
        ],
        "newsletter": [
          "read",
          "create",
          "send",
        ],
        "order": [
          "read",
          "refund",
        ],
        "page": [
          "update",
        ],
        "product": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "session": [
          "list",
          "revoke",
          "delete",
        ],
        "settings": [
          "manage",
        ],
        "user": [
          "create",
          "list",
          "set-role",
          "ban",
          "impersonate",
          "impersonate-admins",
          "delete",
          "set-password",
          "set-email",
          "set-phone",
          "get",
          "update",
        ],
        "video": [
          "read",
          "delete",
        ],
      }
    `)
  })
})

describe("the website's roles", () => {
  it("keeps the admin's permissions", () => {
    expect(ROLES[ROLE_CODES.ADMIN].statements).toMatchInlineSnapshot(`
      {
        "admin": [
          "access",
        ],
        "analytics": [
          "read",
        ],
        "auditLog": [
          "read",
        ],
        "blog": [
          "read",
          "update",
          "publish",
        ],
        "category": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "course": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "license": [
          "assign",
          "resend",
          "revoke",
        ],
        "newsletter": [
          "read",
          "create",
          "send",
        ],
        "order": [
          "read",
          "refund",
        ],
        "page": [
          "update",
        ],
        "product": [
          "create",
          "read",
          "update",
          "delete",
        ],
        "session": [
          "list",
          "revoke",
          "delete",
        ],
        "settings": [
          "manage",
        ],
        "user": [
          "create",
          "list",
          "set-role",
          "ban",
          "impersonate",
          "delete",
          "set-password",
          "set-email",
          "set-phone",
          "get",
          "update",
        ],
        "video": [
          "read",
          "delete",
        ],
      }
    `)
  })

  it("keeps the editor's and the customer's permissions", () => {
    expect({ customer: ROLES[ROLE_CODES.CUSTOMER].statements, editor: ROLES[ROLE_CODES.EDITOR].statements }).toMatchInlineSnapshot(`
      {
        "customer": {},
        "editor": {
          "admin": [
            "access",
          ],
          "blog": [
            "read",
            "update",
            "publish",
          ],
          "category": [
            "create",
            "read",
            "update",
            "delete",
          ],
          "course": [
            "create",
            "read",
            "update",
            "delete",
          ],
          "newsletter": [
            "read",
            "create",
            "send",
          ],
          "page": [
            "update",
          ],
          "video": [
            "read",
            "delete",
          ],
        },
      }
    `)
  })
})

describe("the order of the website's access control", () => {
  it("declares each resource once, in resource order after Better Auth's own, and grants admins all of them in that order", () => {
    expect(Object.entries(ac.statements).map(([resource, actions]) => [resource, [...actions]])).toStrictEqual([
      ["user", [...defaultStatements.user]],
      ["session", [...defaultStatements.session]],
      ["admin", ["access"]],
      ["analytics", ["read"]],
      ["auditLog", ["read"]],
      ["blog", ["read", "update", "publish"]],
      ["category", ["create", "read", "update", "delete"]],
      ["course", ["create", "read", "update", "delete"]],
      ["license", ["assign", "resend", "revoke"]],
      ["newsletter", ["read", "create", "send"]],
      ["order", ["read", "refund"]],
      ["page", ["update"]],
      ["product", ["create", "read", "update", "delete"]],
      ["settings", ["manage"]],
      ["video", ["read", "delete"]],
    ])
    expect(Object.keys(ROLES[ROLE_CODES.ADMIN].statements)).toStrictEqual([
      "admin",
      "analytics",
      "auditLog",
      "blog",
      "category",
      "course",
      "license",
      "newsletter",
      "order",
      "page",
      "product",
      "settings",
      "video",
      "user",
      "session",
    ])
  })
})
