import { createAccessControl } from "better-auth/plugins/access"
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

const ROLE_SET = new Set<string>(AUTH.ROLES)

export const isRole = (value: string | null | undefined): value is Auth["role"] => ROLE_SET.has(value ?? "")

export const APP_STATEMENTS = {
  admin: ["access"],
  analytics: ["read"],
  auditLog: ["read"],
  blog: ["read", "update", "publish"],
  category: ["create", "read", "update", "delete"],
  course: ["create", "read", "update", "delete"],
  license: ["assign", "resend", "revoke"],
  newsletter: ["read", "create", "send"],
  order: ["read", "refund"],
  page: ["update"],
  product: ["create", "read", "update", "delete"],
  settings: ["manage"],
  video: ["read", "delete"],
} as const

export const ac = createAccessControl({ ...defaultStatements, ...APP_STATEMENTS })

export const ROLES = {
  [AUTH.ROLE.ADMIN]: ac.newRole({ ...APP_STATEMENTS, ...adminAc.statements }),
  [AUTH.ROLE.EDITOR]: ac.newRole({
    admin: APP_STATEMENTS.admin,
    blog: APP_STATEMENTS.blog,
    category: APP_STATEMENTS.category,
    course: APP_STATEMENTS.course,
    newsletter: APP_STATEMENTS.newsletter,
    page: APP_STATEMENTS.page,
    video: APP_STATEMENTS.video,
  }),
  [AUTH.ROLE.CUSTOMER]: ac.newRole({}),
}

export const hasPermission = ({
  permission,
  role,
}: {
  readonly permission: Auth["permission"]
  readonly role: string | null | undefined
}): boolean => isRole(role) && ROLES[role].authorize(permission).success

export const pagePermissions = (pages: Auth["pages"]): Auth["permission"][] =>
  pages.flatMap(({ staticData }) => staticData?.permission ?? [])
