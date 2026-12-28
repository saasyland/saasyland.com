import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { auditLog } from "~/src/modules/audit-log/audit-log.schema"

export const auditEntries = () =>
  db.select({ action: auditLog.action, actorId: auditLog.actorId, targetId: auditLog.targetId }).from(auditLog)
