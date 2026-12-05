import type * as zod from "zod"

import type { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import type { getAuditLog } from "~/src/modules/audit-log/use-cases/get-audit-log"

export interface AuditLog {
  select: typeof auditLog.$inferSelect
  insert: typeof auditLog.$inferInsert
  event: Omit<typeof auditLog.$inferInsert, "createdAt" | "id" | "updatedAt">
  listRow: Awaited<ReturnType<typeof getAuditLog>>["rows"][number]
  filters: zod.output<typeof auditLogZodSchemas.getAuditLog>["filters"]
  getAuditLog: zod.input<typeof auditLogZodSchemas.getAuditLog>
}
