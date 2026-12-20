import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

export const AuditLogTimeCell = ({ createdAt }: Readonly<Pick<AuditLog["listRow"], "createdAt">>): JSX.Element => {
  const t = useTranslations("dates")

  return (
    <time className="text-sm text-foreground" dateTime={createdAt.toISOString()}>
      {t("dateTime", { value: createdAt })}
    </time>
  )
}
