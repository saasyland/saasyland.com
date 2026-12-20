import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { AUDIT_LOG_ACTION, type AuditLogAction } from "~/src/modules/audit-log/audit-log.constants"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const AUDIT_LOG_ACTION_BADGES: Record<AuditLogAction, BadgeVariant> = {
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

export const AuditLogActionBadge = ({ action }: { readonly action: AuditLogAction }): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.actions")

  return <Badge variant={AUDIT_LOG_ACTION_BADGES[action]}>{t(action)}</Badge>
}
