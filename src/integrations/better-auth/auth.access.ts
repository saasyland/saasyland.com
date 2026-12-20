import { type RoleAuthorizeRequest, createAccessControl } from "better-auth/plugins/access"
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access"

export const ROLE_CODES = {
  ADMIN: "admin",
  CUSTOMER: "customer",
  EDITOR: "editor",
} as const

export type Role = (typeof ROLE_CODES)[keyof typeof ROLE_CODES]

export const ROLE_VALUES = [ROLE_CODES.ADMIN, ROLE_CODES.EDITOR, ROLE_CODES.CUSTOMER] as const satisfies readonly Role[]

export const DEFAULT_ROLE_CODE = ROLE_CODES.CUSTOMER

const ROLE_SET = new Set<string>(ROLE_VALUES)

export const isRole = (value: string | null | undefined): value is Role => typeof value === "string" && ROLE_SET.has(value)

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
  [ROLE_CODES.ADMIN]: ac.newRole({ ...APP_STATEMENTS, ...adminAc.statements }),
  [ROLE_CODES.EDITOR]: ac.newRole({
    admin: APP_STATEMENTS.admin,
    blog: APP_STATEMENTS.blog,
    category: APP_STATEMENTS.category,
    course: APP_STATEMENTS.course,
    newsletter: APP_STATEMENTS.newsletter,
    page: APP_STATEMENTS.page,
    video: APP_STATEMENTS.video,
  }),
  [ROLE_CODES.CUSTOMER]: ac.newRole({}),
}

export type Permission = RoleAuthorizeRequest<typeof ac.statements>

export const hasPermission = ({
  permission,
  role,
}: {
  readonly permission: Permission
  readonly role: string | null | undefined
}): boolean => isRole(role) && ROLES[role].authorize(permission).success
