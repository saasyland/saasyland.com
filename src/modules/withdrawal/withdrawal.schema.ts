import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { license } from "~/src/modules/license/license.schema"
import { user } from "~/src/modules/user/user.schema"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

export const withdrawal = sqliteTable(
  "withdrawal",
  {
    acknowledgedAt: integer("acknowledged_at", { mode: "timestamp_ms" }),
    channel: text("channel", { enum: WITHDRAWAL.CHANNELS }).notNull(),
    eligibility: text("eligibility", { enum: WITHDRAWAL.ELIGIBILITIES }).notNull(),
    email: text("email", { length: AUTH.LIMITS.emailMaxLength }).notNull(),
    id: text("id").primaryKey(),
    licenseId: text("license_id").references(() => license.id, { onDelete: "set null" }),
    locale: text("locale", { enum: I18N.SUPPORTED_LOCALES }).notNull(),
    name: text("name", { length: AUTH.LIMITS.nameMaxLength }).notNull(),
    polarOrderId: text("polar_order_id", { length: POLAR.ID_MAX_LENGTH }),
    reference: text("reference", { length: WITHDRAWAL.LIMITS.referenceMaxLength }).notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    index("withdrawal_user_created_at_idx").on(table.userId, table.createdAt),
    index("withdrawal_license_id_idx").on(table.licenseId),
  ],
)
