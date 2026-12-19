import { type RoleAuthorizeRequest, createAccessControl } from "better-auth/plugins/access"
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access"

import { ROLE_CODES, isRole } from "~/src/integrations/better-auth/auth.roles"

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

export const STAFF_PERMISSION = { admin: ["access"] } as const satisfies Permission

export const isStaff = (role: string | null | undefined): boolean => hasPermission({ permission: STAFF_PERMISSION, role })

interface TwoFactorHolder {
  readonly role?: string | null | undefined
  readonly twoFactorEnabled?: boolean | null | undefined
}

export const lacksStaffTwoFactor = ({ role, twoFactorEnabled }: TwoFactorHolder): boolean => twoFactorEnabled !== true && isStaff(role)
