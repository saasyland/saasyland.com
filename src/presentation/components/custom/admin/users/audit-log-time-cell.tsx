import type { JSX } from "react"

import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const AuditLogTimeCell = ({ createdAt }: Readonly<Pick<AuditLog["listRow"], "createdAt">>): JSX.Element => {
  const format = useFormat()

  return (
    <time className="text-sm text-foreground" dateTime={createdAt.toISOString()}>
      {format.date({ value: createdAt })}
    </time>
  )
}
