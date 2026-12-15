import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/utils/pagination"
import { AUDIT_LOG_ACTION, type AuditLogAction } from "~/src/modules/audit-log/audit-log.constants"
import { USER_STATUS } from "~/src/modules/user/user.constants"
import type { UserStatus } from "~/src/modules/user/user.utils"

import type { BadgeVariant } from "~/src/presentation/components/shadcn/badge"

export const ADMIN_PAGE_CLASS = "flex w-full animate-in flex-col space-y-8 duration-500 fade-in-50"

export const USER_STATUS_BADGES: Record<UserStatus, BadgeVariant> = {
  [USER_STATUS.ACTIVE]: "accent",
  [USER_STATUS.BANNED]: "destructive",
  [USER_STATUS.PENDING]: "warning",
}

export const AUDIT_LOG_ACTION_BADGES: Record<AuditLogAction, BadgeVariant> = {
  [AUDIT_LOG_ACTION.ASSIGN_LICENSE]: "accent",
  [AUDIT_LOG_ACTION.BAN]: "destructive",
  [AUDIT_LOG_ACTION.CREATE]: "accent",
  [AUDIT_LOG_ACTION.DELETE]: "destructive",
  [AUDIT_LOG_ACTION.IMPERSONATE]: "warning",
  [AUDIT_LOG_ACTION.INVITE]: "accent",
  [AUDIT_LOG_ACTION.REFUND]: "warning",
  [AUDIT_LOG_ACTION.REPLACE_LICENSE_KEY]: "warning",
  [AUDIT_LOG_ACTION.RESEND_PURCHASE_CONFIRMATION]: "neutral",
  [AUDIT_LOG_ACTION.REVOKE_INVITATION]: "destructive",
  [AUDIT_LOG_ACTION.REVOKE_LICENSE]: "destructive",
  [AUDIT_LOG_ACTION.REVOKE_SESSION]: "warning",
  [AUDIT_LOG_ACTION.REVOKE_SESSIONS]: "warning",
  [AUDIT_LOG_ACTION.SEND_NEWSLETTER]: "neutral",
  [AUDIT_LOG_ACTION.SET_PASSWORD]: "warning",
  [AUDIT_LOG_ACTION.SET_ROLE]: "neutral",
  [AUDIT_LOG_ACTION.STOP_IMPERSONATING]: "neutral",
  [AUDIT_LOG_ACTION.UNBAN]: "accent",
  [AUDIT_LOG_ACTION.UPDATE]: "neutral",
  [AUDIT_LOG_ACTION.UPDATE_BUSINESS_PROFILE]: "neutral",
}

export const ADMIN_DASHBOARD_PREVIEW_PAGINATION = { pageIndex: 0, pageSize: PREVIEW_PAGE_SIZE } as const

export const DASHBOARD_PANELS_CLASS = "grid gap-6 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2"

export const DASHBOARD_LIST_CLASS =
  "flex flex-col divide-y divide-border empty:hidden [&>li]:flex [&>li]:min-w-0 [&>li]:gap-3 [&>li]:py-3 [&>li]:first:pt-0 [&>li]:last:pb-0"

export const ADMIN_USER_DETAILS = ["role", "status", "emailVerified", "twoFactorEnabled", "timezone", "createdAt", "updatedAt"] as const

export const USER_COLUMN_SIZES = {
  createdAt: 272,
  emailVerified: 168,
  role: 136,
  status: 144,
  timezone: 248,
  twoFactorEnabled: 184,
  updatedAt: 272,
  user: 280,
} as const

export const AUDIT_LOG_COLUMN_SIZES = {
  account: 240,
  action: 200,
  country: 152,
  createdAt: 232,
  details: 248,
} as const

export const INVITATION_COLUMN_SIZES = {
  date: 192,
  email: 264,
  invitedBy: 192,
  role: 128,
  status: 144,
} as const

export const DASHBOARD_COLUMN_SIZES = {
  count: 184,
  date: 176,
  name: 256,
  user: 280,
} as const
