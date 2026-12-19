import type { JSX } from "react"

import { AUDIT_LOG_ACTION_TARGETS, AUDIT_LOG_TARGET } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { AuditLogAccount } from "~/src/presentation/components/custom/admin/users/audit-log-account"
import { AuditLogItem } from "~/src/presentation/components/custom/admin/users/audit-log-item"

export const AuditLogTargetCell = ({
  action,
  target,
  targetId,
}: Readonly<Pick<AuditLog["listRow"], "action" | "target" | "targetId">>): JSX.Element => {
  const kind = AUDIT_LOG_ACTION_TARGETS[action]

  if (kind === AUDIT_LOG_TARGET.ACCOUNT) {
    return <AuditLogAccount account={target} id={targetId} />
  }

  return <AuditLogItem id={targetId} kind={kind} />
}
