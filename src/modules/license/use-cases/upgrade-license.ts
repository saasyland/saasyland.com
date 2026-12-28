import "@tanstack/react-start/server-only"

import { and, eq, inArray, notExists } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { lowerTiers } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { matchActivationLimit } from "~/src/modules/license/use-cases/match-activation-limit"
import { revokedOrder } from "~/src/modules/license/use-cases/revoke-license"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

export const upgradeLicense = async ({
  origin,
  polarOrderId,
  tier,
  userId,
}: License["upgrade"] & {
  readonly polarOrderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}): Promise<boolean> => {
  const current = await getLicense(userId)

  if (current?.status === LICENSE.STATUS.ACTIVE && current.polarOrderId === origin.order && current.polarLicenseKeyId) {
    const belowTier = inArray(license.tier, lowerTiers(tier))
    const orderStands = notExists(revokedOrder(polarOrderId))

    await db
      .update(license)
      .set({ tier })
      .where(
        and(
          eq(license.userId, userId),
          eq(license.polarOrderId, origin.order),
          eq(license.status, LICENSE.STATUS.ACTIVE),
          belowTier,
          orderStands,
        ),
      )
    await matchActivationLimit(userId)

    return true
  }

  return false
}
