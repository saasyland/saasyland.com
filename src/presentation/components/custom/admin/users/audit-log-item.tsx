import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { AUDIT_LOG_TARGET, AuditLogTarget } from "~/src/modules/audit-log/audit-log.constants"

interface AuditLogItemProps {
  readonly id: string
  readonly kind: Exclude<AuditLogTarget, typeof AUDIT_LOG_TARGET.ACCOUNT>
}

export const AuditLogItem = ({ id, kind }: AuditLogItemProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table.targets")

  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <span className="text-sm font-medium text-foreground">{t(kind)}</span>
      <span className="truncate font-mono text-spec text-muted-foreground">{id}</span>
    </div>
  )
}
