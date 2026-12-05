import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { COUNTRY_CODE_LENGTH, type CountryCode } from "~/src/modules/_core/constants/country"
import { AUDIT_LOG_ACTIONS } from "~/src/modules/audit-log/audit-log.constants"
import { BAN_REASON_MAX_LENGTH } from "~/src/modules/user/user.constants"

export const auditLog = sqliteTable(
  "audit_log",
  {
    action: text("action", { enum: AUDIT_LOG_ACTIONS }).notNull(),
    actorId: text("actor_id").notNull(),
    banExpiresAt: integer("ban_expires_at", { mode: "timestamp_ms" }),
    banReason: text("ban_reason", { length: BAN_REASON_MAX_LENGTH }),
    country: text("country", { length: COUNTRY_CODE_LENGTH }).$type<CountryCode>(),
    id: text("id").primaryKey(),
    role: text("role"),
    targetId: text("target_id").notNull(),
    ...timestamps(),
  },
  (table) => [index("audit_log_created_at_idx").on(table.createdAt)],
)
