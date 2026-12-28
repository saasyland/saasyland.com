import { sqliteTable, text } from "drizzle-orm/sqlite-core"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"

import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"

export const businessProfile = sqliteTable("business_profile", {
  address: text("address", { length: BUSINESS_PROFILE.LIMITS.addressMaxLength }).notNull().default(""),
  id: text("id").primaryKey().default(BUSINESS_PROFILE.ID),
  logo: text("logo"),
  name: text("name", { length: BUSINESS_PROFILE.LIMITS.nameMaxLength }).notNull().default(APP_NAME),
  supportEmail: text("support_email", { length: AUTH.LIMITS.emailMaxLength }).notNull().default(CONTACT_EMAIL),
  ...timestamps(),
})
