import type * as zod from "zod"

import type { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import type { getAuditLog } from "~/src/modules/audit-log/use-cases/get-audit-log"

export interface AuditLog {
  select: typeof auditLog.$inferSelect
  insert: typeof auditLog.$inferInsert
  event: Omit<typeof auditLog.$inferInsert, "createdAt" | "id" | "updatedAt">
  listRow: Awaited<ReturnType<typeof getAuditLog>>["rows"][number]
  target: (typeof AUDIT_LOG.TARGET)[keyof typeof AUDIT_LOG.TARGET]
  account: zod.output<typeof auditLogZodSchemas.account>
  auditedUser: zod.output<typeof auditLogZodSchemas.auditedUser>
  ban: zod.output<typeof auditLogZodSchemas.ban>
  callbackParams: zod.output<typeof auditLogZodSchemas.callbackParams>
  endedSession: zod.output<typeof auditLogZodSchemas.endedSession>
  errorRedirect: zod.output<typeof auditLogZodSchemas.errorRedirect>
  getAuditLog: zod.input<typeof auditLogZodSchemas.getAuditLog>
  impersonation: zod.output<typeof auditLogZodSchemas.impersonation>
  impersonator: zod.output<typeof auditLogZodSchemas.impersonator>
  updatedBan: zod.output<typeof auditLogZodSchemas.updatedBan>
  updateUser: zod.output<typeof auditLogZodSchemas.updateUser>
  withAuditedUser: zod.output<typeof auditLogZodSchemas.withAuditedUser>
  withUser: zod.output<typeof auditLogZodSchemas.withUser>
}
