import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { User } from "~/src/modules/user/user.types"

export const revokeAccountLicense = async (userId: User["select"]["id"]): Promise<void> => {
  await db
    .update(license)
    .set({ status: LICENSE.STATUS.REVOKED })
    .where(and(eq(license.userId, userId), eq(license.status, LICENSE.STATUS.ACTIVE)))
}
