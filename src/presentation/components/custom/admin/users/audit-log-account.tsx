import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { TEXT_LINK_CLASS } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

interface AuditLogAccountProps {
  readonly account: AuditLog["listRow"]["actor"]
  readonly id: string
}

export const AuditLogAccount = ({ account, id }: AuditLogAccountProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")

  if (account === undefined) {
    return (
      <div className="flex max-w-64 min-w-0 flex-col">
        <span className="text-sm text-muted-foreground">{t("deletedAccount")}</span>
        <span className="truncate font-mono text-spec text-muted-foreground">{id}</span>
      </div>
    )
  }

  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <Link className={cn("truncate", TEXT_LINK_CLASS)} params={{ userId: id }} to="/admin/users/$userId">
        {account.name}
      </Link>
      <span className="truncate text-spec text-muted-foreground">{account.email}</span>
    </div>
  )
}
