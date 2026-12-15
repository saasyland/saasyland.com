import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { requestCountry } from "~/src/modules/_core/constants/country"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

export const recordAuditEvent = async (event: AuditLog["event"]): Promise<void> => {
  await db.insert(auditLog).values({ ...event, id: v7() })
}

export const recordRequestAuditEvent = (event: Omit<AuditLog["event"], "country">): Promise<void> =>
  recordAuditEvent({ ...event, country: requestCountry(getRequest().headers) })
