import "@tanstack/react-start/server-only"

import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

export const recordAuditEvent = async (event: AuditLog["event"]): Promise<void> => {
  await db.insert(auditLog).values({ ...event, id: v7() })
}
