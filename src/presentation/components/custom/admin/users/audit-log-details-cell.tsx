import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { useAuditLogDetails } from "~/src/hooks/use-audit-log-details"

export const AuditLogDetailsCell = ({
  action,
  banExpiresAt,
  banReason,
  role,
}: Readonly<Pick<AuditLog["listRow"], "action" | "banExpiresAt" | "banReason" | "role">>): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")
  const auditLogDetails = useAuditLogDetails()

  const [summary = "", note = ""] = auditLogDetails({ action, banExpiresAt, banReason, role })

  if (summary.length === 0) {
    return <span className="text-sm text-muted-foreground">{t("none")}</span>
  }

  return (
    <div className="flex max-w-64 min-w-0 flex-col text-sm">
      <span className="truncate text-foreground" title={summary}>
        {summary}
      </span>
      {note.length > 0 && <span className="truncate text-spec text-muted-foreground">{note}</span>}
    </div>
  )
}
