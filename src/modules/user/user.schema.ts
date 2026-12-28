import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Timezone } from "~/src/modules/_core/types/timezone"
import { USER } from "~/src/modules/user/user.constants"

export const user = sqliteTable(
  "user",
  {
    banExpires: integer("ban_expires", { mode: "timestamp_ms" }),
    banReason: text("ban_reason", { length: USER.BAN_REASON_MAX_LENGTH }),
    banned: integer("banned", { mode: "boolean" }).default(false).notNull(),
    email: text("email", { length: AUTH.DECLARED_COLUMN_LENGTH.EMAIL }).notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" }).default(false).notNull(),
    id: text("id").primaryKey(),
    image: text("image", { length: AUTH.IMAGE_URL_MAX_LENGTH }),
    name: text("name", { length: AUTH.DECLARED_COLUMN_LENGTH.NAME }).notNull(),
    role: text("role", { enum: AUTH.ROLES }).default(AUTH.DEFAULT_ROLE).notNull(),
    timezone: text("timezone").$type<Timezone["code"]>().default(I18N.DEFAULT_TIMEZONE).notNull(),
    twoFactorEnabled: integer("two_factor_enabled", { mode: "boolean" }).default(false).notNull(),
    ...timestamps(),
  },
  (table) => [index("user_createdAt_idx").on(table.createdAt), index("user_role_createdAt_idx").on(table.role, table.createdAt)],
)
