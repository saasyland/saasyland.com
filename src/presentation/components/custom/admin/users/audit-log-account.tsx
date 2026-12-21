import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { cn } from "~/src/lib/cn"

import { TEXT_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

interface AuditLogAccountProps extends Omit<ComponentProps<"div">, "children"> {
  readonly account: AuditLog["listRow"]["actor"]
  readonly accountId: string
}

export const AuditLogAccount = ({ account, accountId, className, ...props }: AuditLogAccountProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")

  if (account) {
    return (
      <div className={cn("flex max-w-64 min-w-0 flex-col", className)} {...props}>
        <Link className={cn("truncate", TEXT_LINK_CLASS)} params={{ userId: accountId }} to="/admin/users/$userId">
          {account.name}
        </Link>
        <span className="truncate text-spec text-muted-foreground">{account.email}</span>
      </div>
    )
  }

  return (
    <div className={cn("flex max-w-64 min-w-0 flex-col", className)} {...props}>
      <span className="text-sm text-muted-foreground">{t("deletedAccount")}</span>
      <span className="truncate font-mono text-spec text-muted-foreground">{accountId}</span>
    </div>
  )
}
