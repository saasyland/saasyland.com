import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

export const getActiveLicenseHolder = async (userId: User["select"]["id"]) => {
  const [holder] = await db
    .select({ email: user.email, id: user.id, license })
    .from(license)
    .innerJoin(user, eq(user.id, license.userId))
    .where(eq(license.userId, userId))
    .limit(1)

  if (holder?.license.status === LICENSE.STATUS.ACTIVE && holder.license.polarOrderId) {
    return { license: { ...holder.license, polarOrderId: holder.license.polarOrderId }, recipient: { email: holder.email, id: holder.id } }
  }

  throw new AppError(ERROR_CODES.NOT_FOUND)
}
