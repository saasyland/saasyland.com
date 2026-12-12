import "@tanstack/react-start/server-only"

import { type SQL, eq, inArray } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { license } from "~/src/modules/license/license.schema"
import { user } from "~/src/modules/user/user.schema"

export const holdsLicenseKey = (text: string): SQL =>
  inArray(user.id, db.select({ userId: license.userId }).from(license).where(eq(license.key, text)))
