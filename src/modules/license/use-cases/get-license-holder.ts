import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { user } from "~/src/modules/user/user.schema"

interface LicenseHolder {
  readonly license: License["select"] & { readonly polarOrderId: string }
  readonly recipient: Readonly<{ email: string; id: string }>
}

export const getActiveLicenseHolder = async (userId: string): Promise<LicenseHolder> => {
  const [holder] = await db
    .select({ email: user.email, id: user.id, license })
    .from(license)
    .innerJoin(user, eq(user.id, license.userId))
    .where(eq(license.userId, userId))
    .limit(1)

  if (holder?.license.status !== LICENSE_STATUS.ACTIVE || holder.license.polarOrderId === null) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  return { license: { ...holder.license, polarOrderId: holder.license.polarOrderId }, recipient: { email: holder.email, id: holder.id } }
}
