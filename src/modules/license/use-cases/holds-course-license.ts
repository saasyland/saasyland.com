import "@tanstack/react-start/server-only"

import { type SQL, and, eq, inArray } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { COURSE_LICENSE_TIERS, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { User } from "~/src/modules/user/user.types"

export const courseLicenseOf = (userId: User["select"]["id"]): SQL | undefined =>
  and(eq(license.userId, userId), eq(license.status, LICENSE_STATUS.ACTIVE), inArray(license.tier, COURSE_LICENSE_TIERS))

export const holdsCourseLicense = async (userId: User["select"]["id"]): Promise<boolean> => {
  const [held] = await db.select({ id: license.id }).from(license).where(courseLicenseOf(userId)).limit(1)

  return Boolean(held)
}
