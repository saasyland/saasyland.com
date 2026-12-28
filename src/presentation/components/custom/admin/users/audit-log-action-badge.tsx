import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const AUDIT_LOG_ACTION_BADGES: Record<AuditLog["select"]["action"], BadgeVariant> = {
  [AUDIT_LOG.ACTION.ASSIGN_LICENSE]: "accent",
  [AUDIT_LOG.ACTION.BAN]: "destructive",
  [AUDIT_LOG.ACTION.CREATE]: "accent",
  [AUDIT_LOG.ACTION.DELETE]: "destructive",
  [AUDIT_LOG.ACTION.IMPERSONATE]: "warning",
  [AUDIT_LOG.ACTION.INVITE]: "accent",
  [AUDIT_LOG.ACTION.REFUND]: "warning",
  [AUDIT_LOG.ACTION.REPLACE_LICENSE_KEY]: "warning",
  [AUDIT_LOG.ACTION.RESEND_PURCHASE_CONFIRMATION]: "neutral",
  [AUDIT_LOG.ACTION.REVOKE_INVITATION]: "destructive",
  [AUDIT_LOG.ACTION.REVOKE_LICENSE]: "destructive",
  [AUDIT_LOG.ACTION.REVOKE_SESSION]: "warning",
  [AUDIT_LOG.ACTION.REVOKE_SESSIONS]: "warning",
  [AUDIT_LOG.ACTION.SEND_NEWSLETTER]: "neutral",
  [AUDIT_LOG.ACTION.SET_PASSWORD]: "warning",
  [AUDIT_LOG.ACTION.SET_ROLE]: "neutral",
  [AUDIT_LOG.ACTION.STOP_IMPERSONATING]: "neutral",
  [AUDIT_LOG.ACTION.UNBAN]: "accent",
  [AUDIT_LOG.ACTION.UPDATE]: "neutral",
  [AUDIT_LOG.ACTION.UPDATE_BUSINESS_PROFILE]: "neutral",
}

export const AuditLogActionBadge = ({ action }: { readonly action: AuditLog["select"]["action"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.actions")

  return <Badge variant={AUDIT_LOG_ACTION_BADGES[action]}>{t(action)}</Badge>
}
