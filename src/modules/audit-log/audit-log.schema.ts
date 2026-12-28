import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { Country } from "~/src/modules/_core/types/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { USER } from "~/src/modules/user/user.constants"

export const auditLog = sqliteTable(
  "audit_log",
  {
    action: text("action", { enum: AUDIT_LOG.ACTIONS }).notNull(),
    actorId: text("actor_id").notNull(),
    banExpiresAt: integer("ban_expires_at", { mode: "timestamp_ms" }),
    banReason: text("ban_reason", { length: USER.BAN_REASON_MAX_LENGTH }),
    country: text("country", { length: ZOD_FIELDS.COUNTRY_CODE_LENGTH }).$type<Country["code"]>(),
    id: text("id").primaryKey(),
    role: text("role"),
    targetId: text("target_id").notNull(),
    ...timestamps(),
  },
  (table) => [index("audit_log_created_at_idx").on(table.createdAt)],
)
