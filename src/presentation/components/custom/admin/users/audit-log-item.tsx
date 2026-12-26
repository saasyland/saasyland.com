import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { AUDIT_LOG_TARGET, AuditLogTarget } from "~/src/modules/audit-log/audit-log.constants"

interface AuditLogItemProps extends Omit<ComponentProps<"div">, "children"> {
  readonly itemId: string
  readonly kind: Exclude<AuditLogTarget, typeof AUDIT_LOG_TARGET.ACCOUNT>
}

export const AuditLogItem = ({ className, itemId, kind, ...props }: AuditLogItemProps): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table.targets")

  return (
    <div className={cn("flex max-w-64 min-w-0 flex-col", className)} {...props}>
      <span className="text-sm font-medium text-foreground">{t(kind)}</span>
      <span className="truncate font-mono text-spec text-muted-foreground">{itemId}</span>
    </div>
  )
}
