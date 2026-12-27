import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { license } from "~/src/modules/license/license.schema"
import type { LicenseUpgrade } from "~/src/modules/license/license.utils"
import { matchActivationLimit } from "~/src/modules/license/use-cases/match-activation-limit"
import type { User } from "~/src/modules/user/user.types"

interface RevertLicenseUpgradeInput extends LicenseUpgrade {
  readonly userId: User["select"]["id"]
}

export const revertLicenseUpgrade = async ({ origin, tier, userId }: RevertLicenseUpgradeInput): Promise<void> => {
  await db
    .update(license)
    .set({ tier: origin.tier })
    .where(and(eq(license.userId, userId), eq(license.polarOrderId, origin.order), eq(license.tier, tier)))
  await matchActivationLimit(userId)
}
