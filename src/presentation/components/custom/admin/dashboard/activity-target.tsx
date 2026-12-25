import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUDIT_LOG_ACTION_TARGETS, AUDIT_LOG_TARGET } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { cn } from "~/src/lib/cn"

import { TEXT_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

export const ActivityTarget = ({ entry }: { readonly entry: AuditLog["listRow"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")
  const kind = AUDIT_LOG_ACTION_TARGETS[entry.action]

  if (kind !== AUDIT_LOG_TARGET.ACCOUNT) {
    return (
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="shrink-0 font-medium text-foreground">{t(`targets.${kind}`)}</span>
        <span className="truncate font-mono text-spec text-muted-foreground">{entry.targetId}</span>
      </span>
    )
  }

  if (entry.target) {
    return (
      <Link className={cn("truncate", TEXT_LINK_CLASS)} params={{ userId: entry.targetId }} to="/admin/users/$userId">
        {entry.target.name}
      </Link>
    )
  }

  return <span className="truncate text-muted-foreground">{t("deletedAccount")}</span>
}
